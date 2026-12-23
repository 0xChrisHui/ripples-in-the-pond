import { supabaseAdmin } from '@/src/lib/supabase';
import { guardedWallet } from '@/src/lib/chain/broadcast/guarded-wallet';
import { broadcastOperator } from '@/src/lib/chain/broadcast/operator';
import { getAddress } from 'viem';
import { getChainPublicClient } from '@/src/lib/chain/multichain/public-client';
import { operatorWalletClient } from '@/src/lib/chain/operator-wallet';
import { CHAIN_ID_NUM } from '@/src/lib/chain/chain-config';
import { isRpcOutage } from '@/src/lib/chain/broadcast/rpc-error';
import { isVoucherDead, readOpened, readPackOpenedEvent, readScoreOwner } from '@/src/lib/score-pack/chain';
import { getPackChainConfig, SCORE_PACK_OPENER_ABI } from '@/src/lib/score-pack/contract';
import { transitionOrder, type PackOrderRow } from '@/src/lib/score-pack/orders';
import { OP_MAX_ATTEMPTS, retryDelayMs, shouldAbandon } from '@/src/lib/score-pack/rules';
import { safeMessage } from '@/src/lib/score-pack/redact';
import { buildVoucher, signVoucher } from '@/src/lib/score-pack/voucher';

const OP_RECEIPT_WAIT_MS = 15 * 60_000;
/** 64 个音效 + 新建账户实测约 1.9M；留余量，防持有人用接收回调覆盖烧光代付 Gas。 */
const OPEN_GAS_CAP = 2_500_000n;

export type StepResult = 'opened' | 'abandoned' | 'reverted' | 'requeued' | 'sent' | 'waiting' | 'failed';

/** 链上 opened 为唯一真值：先按 PackOpened 事件收口，不依赖用户上报的 hash。 */
export async function reconcileOrder(order: PackOrderRow, nowMs = Date.now()): Promise<StepResult> {
  const cfg = getPackChainConfig(order.chain_id);
  if (!cfg) return 'waiting';
  const tokenId = BigInt(order.token_id);

  if (await readOpened(cfg, tokenId)) {
    // 优先按订单哈希读回执；读不到事件也照样收口为 opened（链上 opened 是真值）
    const event = await readPackOpenedEvent(cfg, tokenId, order.tx_hash as `0x${string}` | null);
    // 事件读不到时不信任用户上报的哈希（可能是别的交易），置空等下一轮扫描补齐
    await transitionOrder(order.id, order.status, 'opened', {
      tx_hash: event?.txHash.toLowerCase() ?? null,
      block_number: event ? Number(event.blockNumber) : null,
      account_address: event?.account.toLowerCase() ?? null,
      opened_at: new Date().toISOString(), failure_code: null, locked_by: null, lease_expires_at: null,
    });
    return 'opened';
  }

  // 读取失败（RPC 超时等）会抛出 → 本轮该订单记为 failed，订单保持原状（Codex P1-2）
  const owner = await readScoreOwner(order.chain_id, getAddress(order.score_contract), tokenId);
  if (shouldAbandon({
    status: order.status, createdAtMs: Date.parse(order.created_at), nowMs,
    holderStillOwner: owner?.toLowerCase() === order.holder_address, openedOnChain: false,
  })) {
    const reason = owner?.toLowerCase() === order.holder_address ? 'WALLET_TIMEOUT' : 'HOLDER_CHANGED';
    await transitionOrder(order.id, order.status, 'abandoned', { failure_code: reason, locked_by: null });
    return 'abandoned';
  }

  if ((order.status === 'submitted_unknown' || order.status === 'confirming') && order.tx_hash) {
    const client = getChainPublicClient(order.chain_id);
    const receipt = await client.getTransactionReceipt({ hash: order.tx_hash as `0x${string}` })
      .catch((error) => { if (isRpcOutage(error)) throw error; return null; });
    if (receipt?.status === 'reverted') {
      await transitionOrder(order.id, order.status, 'reverted', {
        failure_code: 'TX_REVERTED', block_number: Number(receipt.blockNumber),
      });
      return 'reverted';
    }
    if (!receipt && order.mode === 'op_sponsored' && order.status === 'submitted_unknown'
      && nowMs - Date.parse(order.created_at) > OP_RECEIPT_WAIT_MS) {
      await transitionOrder(order.id, 'submitted_unknown', 'unsent', { tx_hash: null });
      return 'requeued';
    }
    if (!receipt && order.mode === 'eth_self_paid' && order.voucher_deadline
      && await isVoucherDead(cfg, tokenId, order.voucher_deadline)) {
      // 用户自付的交易已丢失且凭证作废：释放占位，本人或新持有人都能重新开包。
      await transitionOrder(order.id, order.status, 'abandoned', { failure_code: 'TX_DROPPED', locked_by: null });
      return 'abandoned';
    }
    if (receipt && order.status === 'submitted_unknown') {
      await transitionOrder(order.id, 'submitted_unknown', 'confirming', { block_number: Number(receipt.blockNumber) });
    }
    return 'waiting';
  }

  // OP 的 unsent：凭证已过期且链上仍未开 → 回到队列，按递增间隔重试。
  // 但"广播抛错"可能是已进 mempool 的超时：运营钱包还有未确认交易（pending nonce > latest nonce）时一律等待（Codex P1-3）
  if (order.status === 'unsent' && order.failure_code === 'HASH_WRITE_UNKNOWN') return 'waiting';
  if (order.status === 'unsent' && order.mode === 'op_sponsored'
    && (order.voucher_deadline ?? 0) * 1000 < nowMs) {
    const operator = operatorWalletClient.account.address;
    const chainClient = getChainPublicClient(order.chain_id);
    const [pending, latest] = await Promise.all([
      chainClient.getTransactionCount({ address: operator, blockTag: 'pending' }),
      chainClient.getTransactionCount({ address: operator, blockTag: 'latest' }),
    ]);
    if (pending !== latest) return 'waiting';
    await transitionOrder(order.id, 'unsent', 'queued', {
      next_attempt_at: new Date(nowMs + retryDelayMs(order.attempts)).toISOString(),
      locked_by: null, lease_expires_at: null,
    });
    return 'requeued';
  }
  return 'waiting';
}

/** OP 代付：先落"发送意图"再广播；广播抛错留在 unsent，由 reconcileOrder 对账后再决定重发。 */
export async function sendSponsoredOrder(order: PackOrderRow, workerId: string, deadline: number): Promise<StepResult> {
  const cfg = getPackChainConfig(order.chain_id);
  if (!cfg || order.chain_id !== CHAIN_ID_NUM) return 'waiting';
  if (!order.sound_ids?.length || !order.track_token_id) {
    // 素材字段缺失不会自己恢复：进终态并留下原因，不要无限等待（Codex P1-4）
    await transitionOrder(order.id, 'queued', 'abandoned', { failure_code: 'MISSING_PACK_FIELDS' });
    return 'abandoned';
  }
  if (order.attempts >= OP_MAX_ATTEMPTS) {
    await transitionOrder(order.id, 'queued', 'abandoned', { failure_code: 'MAX_ATTEMPTS' });
    return 'abandoned';
  }
  const holder = getAddress(order.holder_address);
  const voucher = buildVoucher(BigInt(order.token_id), holder, {
    trackTokenId: BigInt(order.track_token_id), trackCatalogId: '', soundIds: order.sound_ids.map(BigInt),
  });
  const signed = await signVoucher(order.chain_id, cfg.opener, voucher);
  let broadcastHash: `0x${string}` | undefined;
  try {
    const result = await broadcastOperator(operatorWalletClient.account.address, {
      stamp: async () => Boolean(await transitionOrder(order.id, 'queued', 'unsent', {
        attempts: order.attempts + 1, voucher_digest: signed.digest.toLowerCase(),
        voucher_deadline: Number(voucher.deadline), signer_address: signed.signer.toLowerCase(),
        locked_by: workerId, next_attempt_at: null,
      })),
      unstamp: async () => {
        const { error } = await supabaseAdmin.from('score_pack_orders')
          .update({ status: 'queued', attempts: order.attempts, locked_by: null,
            voucher_digest: null, voucher_deadline: null, signer_address: null })
          .eq('id', order.id).eq('locked_by', workerId).eq('status', 'unsent')
          .eq('voucher_digest', signed.digest.toLowerCase()).is('tx_hash', null);
        if (error) throw error;
      },
      send: beforeRaw => guardedWallet(operatorWalletClient.account, operatorWalletClient.chain, beforeRaw).writeContract({
        address: cfg.opener, abi: SCORE_PACK_OPENER_ABI, functionName: 'open',
        args: [voucher, signed.signer, signed.signature], gas: OPEN_GAS_CAP,
      }),
      save: async hash => {
        broadcastHash = hash;
        if (!await transitionOrder(order.id, 'unsent', 'submitted_unknown', { tx_hash: hash.toLowerCase() })) {
          throw Error(`CRITICAL: 开包订单 ${order.id} 哈希未保存 ${hash}`);
        }
      },
    }, deadline);
    return result === 'sent' ? 'sent' : 'waiting';
  } catch (error) {
    if (broadcastHash) {
      // 已收到真实哈希但提交状态写入失败，禁止退回普通 unsent 自动重试分支。
      console.error('[score-pack] CRITICAL: 开包哈希待人工回填', order.id, broadcastHash);
      const { error: persistError } = await supabaseAdmin.from('score_pack_orders')
        .update({ failure_code: 'HASH_WRITE_UNKNOWN', tx_hash: broadcastHash.toLowerCase() })
        .eq('id', order.id).eq('locked_by', workerId).eq('status', 'unsent');
      if (persistError) throw Error(`CRITICAL: 开包哈希未保存 ${broadcastHash}`);
      return 'failed';
    }
    await transitionOrder(order.id, 'unsent', 'unsent', {
      last_error: safeMessage(error, 2000),
      failure_code: 'SEND_FAILED',
    });
    return 'failed';
  }
}
