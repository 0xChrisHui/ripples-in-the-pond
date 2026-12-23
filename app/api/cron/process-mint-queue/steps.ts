import { guardedWallet } from '@/src/lib/chain/broadcast/guarded-wallet';
import { broadcastOperator } from '@/src/lib/chain/broadcast/operator';
import { resolveMaterialRecipient } from '@/src/lib/runtime/material-recipient';
import { getMusicCatalog, getOriginalMintDeployment } from '@/src/lib/music-catalog/asset-registry';
import { selectMaterialJobContract } from '@/src/lib/material-mint/op/target';
import { verifyOpSbtReceipt } from '@/src/lib/material-mint/op/proof';
import { supabaseAdmin } from '@/src/lib/supabase';
import {
  operatorWalletClient,
  publicClient,
} from '@/src/lib/chain/operator-wallet';
import {
  MATERIAL_NFT_ADDRESS,
  MATERIAL_NFT_ABI,
} from '@/src/lib/chain/contracts';
import { isRpcOutage } from '@/src/lib/chain/broadcast/rpc-error';
import { markFailed, markSuccess, resetToPending } from './steps-helpers';

/**
 * 素材 NFT 铸造的状态机 steps（写库辅助函数见 steps-helpers.ts）：
 *   tryConfirmMinting  — 查已发 tx 的 receipt，推进或回退
 *   trySendNew         — 抢 pending + 发 tx + 存 hash（严格区分链上 vs DB 失败）
 */

// minting_onchain 无 tx_hash 超过 3 分钟视为卡住
const STUCK_TIMEOUT_MS = 3 * 60 * 1000;
// P1-4：有 tx_hash 但 receipt 超 15 分钟不出 → 僵尸 tx，转 manual_review
const PENDING_TX_TIMEOUT_MS = 15 * 60 * 1000;

/**
 * 查 minting_onchain 记录：
 * - 有 tx_hash → 查链上 receipt → 完成或回退
 * - 无 tx_hash + 超时 → markFailed(manual_review)（链上状态未知，不能 reset）
 */
export async function tryConfirmMinting() {
  const { data: job } = await supabaseAdmin
    .from('mint_queue')
    .select('*')
    .eq('status', 'minting_onchain')
    .order('updated_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!job) return null;

  if (!job.tx_hash) {
    // P3-6：mint_attempted_at 为空 = 崩溃在发 tx 之前（stamp 在 writeContract 前一步），
    //   链上必定没发 → 安全 reset 重试，不冤判 manual_review。
    if (!job.mint_attempted_at) {
      await resetToPending(job.id, job.retry_count, null);
      return { result: 'reset_before_send', jobId: job.id };
    }
    // 有 attempted 戳但无 tx_hash = 可能已广播 → 超时保守判 manual_review（链上状态未知）
    const age = Date.now() - new Date(job.mint_attempted_at).getTime();
    if (age > STUCK_TIMEOUT_MS) {
      await markFailed(
        job.id,
        'manual_review',
        `attempted but no tx_hash for ${age}ms — chain state unknown, check operator wallet history`,
      );
      return { result: 'stuck_needs_review', jobId: job.id };
    }
    return null; // 窗口内，等下次
  }

  // 有 tx_hash → 查链上结果
  try {
    const receipt = await publicClient.getTransactionReceipt({
      hash: job.tx_hash as `0x${string}`,
    });

    if (receipt.status === 'success') {
      if (job.material_contract_address) {
        selectMaterialJobContract(job.material_contract_address, MATERIAL_NFT_ADDRESS,
          getOriginalMintDeployment(getMusicCatalog().tracks[0].trackId, 10));
        if (await publicClient.getChainId() !== 10) throw new Error('SBT_RPC_CHAIN_MISMATCH');
        const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
        if (block.hash !== receipt.blockHash) throw new Error('SBT_REORG_PENDING');
        verifyOpSbtReceipt(job, receipt, await publicClient.getTransaction({ hash: receipt.transactionHash }));
      }
      await markSuccess(job.id, job.user_id, job.token_id, job.tx_hash);
      return { result: 'confirmed', jobId: job.id, txHash: job.tx_hash };
    }
    // 链上 revert → 安全回退重试（tx 已结束，重新跑不会双重 mint）
    await resetToPending(job.id, job.retry_count, job.tx_hash);
    return { result: 'chain_failed', jobId: job.id };
  } catch (error) {
    // receipt 还没出来。P1-4：以 mint_attempted_at 为锚，超 15min 判僵尸 tx → manual_review；
    // 否则 touch updated_at 让队首轮转（否则老 updated_at 的僵尸行永占队首）
    const anchor = job.mint_attempted_at
      ? new Date(job.mint_attempted_at).getTime()
      : new Date(job.updated_at).getTime();
    // 节点断线只轮转等待，不能当成交易丢失。
    if (!isRpcOutage(error) && Date.now() - anchor > PENDING_TX_TIMEOUT_MS) {
      await markFailed(job.id, 'manual_review', `tx ${job.tx_hash} pending >15min no receipt — chain state unknown`);
      return { result: 'pending_timeout_review', jobId: job.id };
    }
    await supabaseAdmin
      .from('mint_queue')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', job.id);
    return null;
  }
}

/** 抢一条 pending → 发交易 → 立刻存 tx_hash → 返回 */
export async function trySendNew(holder: string, deadline: number) {
  const { data: jobs, error } = await supabaseAdmin.rpc(process.env.MATERIAL_OP_RECIPIENT_SNAPSHOT_READY === '1' || process.env.MATERIAL_OP_SBT_QUEUE_READY === '1'
    ? 'claim_pending_material_job' : 'claim_pending_job');
  if (error || !jobs || jobs.length === 0) return null;

  // 旧RPC投影不含快照；开关改变也必须保留已有任务的真实目标和接收人。
  const claimed = jobs[0];
  const { data: job, error: snapshotError } = await supabaseAdmin.from('mint_queue')
    .select('*').eq('id', claimed.id).eq('status', 'minting_onchain').maybeSingle();
  if (snapshotError || !job) return { result: 'snapshot_read_failed', jobId: claimed.id };

  // 历史或人工写入的任务也必须在发交易前确认对应真实 Track 存在。
  const { data: track, error: trackError } = await supabaseAdmin
    .from('tracks')
    .select('id')
    .eq('week', job.token_id)
    .maybeSingle();
  if (trackError) throw trackError;
  if (!track) {
    await markFailed(job.id, 'manual_review', `track not found for week=${job.token_id}`);
    return { result: 'invalid_track', jobId: job.id };
  }

  const { data: user } = await supabaseAdmin
    .from('users')
    .select('evm_address')
    .eq('id', job.user_id)
    .single();

  if (!user) {
    await markFailed(job.id, 'manual_review', `user not found: ${job.user_id}`);
    return { result: 'no_user', jobId: job.id };
  }

  let recipient: `0x${string}`, mintContract: `0x${string}`;
  try {
    recipient = resolveMaterialRecipient(job.recipient_address, user.evm_address);
    mintContract = selectMaterialJobContract(job.material_contract_address, MATERIAL_NFT_ADDRESS,
      getOriginalMintDeployment(getMusicCatalog().tracks[0].trackId, 10));
    if (job.material_contract_address && (process.env.OP_ORIGINAL_SBT_MINT_MODE !== 'live'
      || await publicClient.getChainId() !== 10)) throw new Error('SBT_MINT_DISABLED');
  } catch {
    await markFailed(job.id, 'manual_review', '原曲接收地址或合约快照无效/新SBT未启用');
    return { result: 'invalid_recipient', jobId: job.id };
  }
  let txHash: `0x${string}` | undefined;
  let attempt = '';
  const saveHash = async (hash: `0x${string}`) => {
    const { data, error } = await supabaseAdmin.from('mint_queue')
      .update({ tx_hash: hash, updated_at: new Date().toISOString() }).eq('id', job.id)
      .eq('status', 'minting_onchain').or(`tx_hash.is.null,tx_hash.eq.${hash}`).select('id').maybeSingle();
    if (error || !data) throw Error(`CRITICAL: 原曲交易 ${hash} 的哈希未写入 ${job.id}`);
  };
  const result = await broadcastOperator(operatorWalletClient.account.address, {
    stamp: async () => {
      const stamp = new Date().toISOString();
      attempt = stamp;
      const { data, error } = await supabaseAdmin.from('mint_queue')
        .update({ mint_attempted_at: stamp, updated_at: stamp }).eq('id', job.id)
        .eq('status', 'minting_onchain').is('mint_attempted_at', null).select('id').maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    unstamp: async () => {
      const { error } = await supabaseAdmin.from('mint_queue').update({ mint_attempted_at: null })
        .eq('id', job.id).eq('mint_attempted_at', attempt).eq('status', 'minting_onchain').is('tx_hash', null);
      if (error) throw error;
    },
    send: beforeRaw => guardedWallet(operatorWalletClient.account, operatorWalletClient.chain, async hash => {
      // 先存库再广播：RPC 回包丢失时，下一轮仍能按同一哈希查到结果，不必转人工。
      await saveHash(hash);
      try { await beforeRaw(hash); } catch (error) {
        // beforeRaw 抛错时交易一定没发出，撤回哈希后才能安全重发。
        const { error: undoError } = await supabaseAdmin.from('mint_queue').update({ tx_hash: null })
          .eq('id', job.id).eq('status', 'minting_onchain').eq('tx_hash', hash);
        if (undoError) throw undoError;
        throw error;
      }
    }).writeContract({
      address: mintContract, abi: MATERIAL_NFT_ABI, functionName: 'mint',
      args: [recipient, BigInt(job.token_id), 1n, '0x'],
    }),
    save: async hash => {
      txHash = hash;
      await saveHash(hash);
    },
  }, deadline, holder);
  if (result === 'blocked') {
    // 仅退回本轮尚未盖戳的领取；未知交易仍交给原有人工复核窗口。
    const { error } = await supabaseAdmin.from('mint_queue').update({ status: 'pending' })
      .eq('id', job.id).eq('status', 'minting_onchain').is('mint_attempted_at', null).is('tx_hash', null);
    if (error) throw error;
  }
  return { result, jobId: job.id, txHash };
}
