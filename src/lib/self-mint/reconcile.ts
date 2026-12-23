import 'server-only';

import { getAddress, type Hex } from 'viem';
import { getChainPublicClient, getRequiredConfirmations } from '@/src/lib/chain/multichain/public-client';
import {
  getChainDefinition,
  getConfiguredScoreDeploymentBlock,
} from '@/src/lib/chain/multichain/registry';
import { ETHEREUM_SCORE_ABI } from './ethereum-score-contract';
import type { SelfMintOrderRow } from './order';

function attemptTimedOut(row: SelfMintOrderRow): boolean {
  const attemptedAt = row.send_attempted_at ? Date.parse(row.send_attempted_at) : 0;
  return attemptedAt > 0
    && Date.now() - attemptedAt > getChainDefinition(row.chain_id).receiptTimeoutMs;
}

async function knownReceipt(row: SelfMintOrderRow, hash: Hex | null) {
  if (!hash) return null;
  try {
    return await getChainPublicClient(row.chain_id).getTransactionReceipt({ hash });
  } catch (error) {
    const missing = error instanceof Error
      && error.name === 'TransactionReceiptNotFoundError';
    if (!missing) throw error;
    return null;
  }
}

async function findRedeemEvent(row: SelfMintOrderRow, receiptBlock?: bigint) {
  const client = getChainPublicClient(row.chain_id);
  const logs = await client.getContractEvents({
    address: getAddress(row.score_contract),
    abi: ETHEREUM_SCORE_ABI,
    eventName: 'ScoreRedeemed',
    args: { orderId: row.order_id },
    fromBlock: receiptBlock ?? getConfiguredScoreDeploymentBlock(row.chain_id),
    toBlock: receiptBlock ?? 'latest',
  });
  return logs.find((log) => (
    log.args.orderId?.toLowerCase() === row.order_id.toLowerCase()
    && log.args.tokenId === BigInt(row.token_id)
    && log.args.recipient && getAddress(log.args.recipient) === getAddress(row.recipient_address)
    && log.args.tokenURIHash?.toLowerCase() === row.uri_hash?.toLowerCase()
  )) ?? null;
}

type AuthorizationOrder = Pick<SelfMintOrderRow, 'chain_id' | 'score_contract' | 'order_id' | 'voucher_deadline'>;

export async function hasExpiredUnusedAuthorization(row: AuthorizationOrder): Promise<boolean> {
  // 本机时间都没到截止点时不必查链；最终判定仍只认链上时间。
  if (row.voucher_deadline == null || Date.now() < row.voucher_deadline * 1000) return false;
  const client = getChainPublicClient(row.chain_id);
  const block = await client.getBlock({ blockTag: 'finalized' });
  // 截止时间当秒仍可兑现。凭证过期与订单未兑现必须由同一个最终确认区块证明。
  if (block.number === null || block.timestamp <= BigInt(row.voucher_deadline)) return false;
  const mapped = await client.readContract({
    address: getAddress(row.score_contract),
    abi: ETHEREUM_SCORE_ABI,
    functionName: 'tokenIdByOrderId',
    args: [row.order_id],
    blockNumber: block.number,
  });
  return mapped === 0n;
}

export async function inspectSelfMintOrder(row: SelfMintOrderRow) {
  const client = getChainPublicClient(row.chain_id);
  const mapped = await client.readContract({
    address: getAddress(row.score_contract),
    abi: ETHEREUM_SCORE_ABI,
    functionName: 'tokenIdByOrderId',
    args: [row.order_id],
  });
  if (mapped !== 0n && mapped !== BigInt(row.token_id)) {
    throw new Error('orderId 映射到了错误 tokenId');
  }

  const hintedHash = row.replacement_tx_hash ?? row.tx_hash;
  const hintedReceipt = await knownReceipt(row, hintedHash);
  if (mapped === 0n) {
    if (hintedReceipt?.status === 'reverted') {
      if (await hasExpiredUnusedAuthorization(row)) {
        return { state: 'reverted' as const, txHash: hintedReceipt.transactionHash };
      }
      return { state: 'pending' as const };
    }
    // 没有回执：钱包里取消、关页或交易丢失。凭证过期且最终确认区块上未兑现，才能放心收口。
    if (await hasExpiredUnusedAuthorization(row)) return { state: 'expired' as const };
    if (attemptTimedOut(row)) return { state: 'uncertain' as const, reason: '发送窗口结束但链上没有 orderId 映射' };
    return { state: 'pending' as const };
  }
  if (!row.token_uri || !row.uri_hash) throw new Error('链上已完成但订单永久身份不完整');

  const [tokenUri, hintedRedeem] = await Promise.all([
    client.readContract({
      address: getAddress(row.score_contract), abi: ETHEREUM_SCORE_ABI,
      functionName: 'tokenURI', args: [mapped],
    }),
    findRedeemEvent(row, hintedReceipt?.blockNumber),
  ]);
  if (tokenUri !== row.token_uri) throw new Error('链上 tokenURI 与冻结订单不一致');
  // 事件保留铸造时的接收人，后来转手不影响订单。上报哈希只是定位事件的提示。
  const redeemed = hintedRedeem ?? (hintedReceipt ? await findRedeemEvent(row) : null);
  if (!redeemed) throw new Error('orderId 映射存在，但 ScoreRedeemed 事件不匹配');

  const receipt = hintedReceipt?.transactionHash === redeemed.transactionHash
    ? hintedReceipt
    : await client.getTransactionReceipt({ hash: redeemed.transactionHash });
  if (receipt.status !== 'success') throw new Error('ScoreRedeemed 所在交易未成功');
  const currentBlock = await client.getBlockNumber();
  const confirmations = currentBlock - receipt.blockNumber + 1n;
  if (confirmations < BigInt(getRequiredConfirmations(row.chain_id))) {
    return {
      state: 'confirming' as const,
      txHash: redeemed.transactionHash,
      blockNumber: receipt.blockNumber,
    };
  }
  return {
    state: 'success' as const,
    txHash: redeemed.transactionHash,
    blockNumber: receipt.blockNumber,
  };
}
