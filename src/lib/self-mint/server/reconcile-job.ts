import 'server-only';

import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/src/lib/supabase';
import { PermanentResourceUnavailableError } from '@/src/lib/permanent-core/attestation';
import { isRpcOutage } from '@/src/lib/chain/broadcast/rpc-error';
import { redact } from '@/src/lib/score-pack/redact';
import type { SelfMintOrderRow } from '../order';
import { inspectSelfMintOrder } from '../reconcile';
import { publishSelfMintSnapshot } from '../snapshot';

/** 有发送痕迹、需要到链上核对的订单；ready_to_sign 只在钱包确认阶段被关页时才会带发送戳。 */
const RECONCILABLE = 'status.in.(submitted,confirming),'
  + 'and(status.in.(manual_review,ready_to_sign),send_attempted_at.not.is.null)';

function releaseLease() {
  return { locked_by: null, lease_expires_at: null, updated_at: new Date().toISOString() };
}

export async function settleClaimedSelfMintOrder(row: SelfMintOrderRow, owner: string) {
  try {
    const inspected = await inspectSelfMintOrder(row);
    if (inspected.state === 'success') {
      try {
        await publishSelfMintSnapshot(row);
      } catch (caught) {
        if (!(caught instanceof PermanentResourceUnavailableError)) throw caught;
        const { error } = await supabaseAdmin.from('score_self_mint_orders').update({
          status: 'confirming', block_number: Number(inspected.blockNumber),
          replacement_tx_hash: row.tx_hash && row.tx_hash !== inspected.txHash
            ? inspected.txHash : null,
          failure_stage: 'snapshot', failure_code: 'SNAPSHOT_PENDING', retryable: false,
          last_error: caught.message.slice(0, 2000), ...releaseLease(),
        }).eq('id', row.id).eq('locked_by', owner);
        if (error) throw error;
        return { processed: 1, status: 'confirming' as const };
      }
      const { error } = await supabaseAdmin.rpc('complete_score_self_mint', {
        p_order_id: row.order_id,
        p_token_id: row.token_id,
        p_tx_hash: inspected.txHash,
        p_block_number: Number(inspected.blockNumber),
      });
      if (error) throw error;
      return { processed: 1, status: 'success' as const };
    }
    if (inspected.state === 'reverted' || inspected.state === 'expired') {
      const { data, error } = await supabaseAdmin.rpc('expire_score_self_mint_order', {
        p_order_id: row.order_id, p_deadline: row.voucher_deadline, p_owner: owner,
        p_failure_code: inspected.state === 'reverted' ? 'TX_REVERTED' : 'AUTHORIZATION_EXPIRED',
      });
      if (error) throw error;
      return { processed: 1, status: (data as SelfMintOrderRow).status };
    }
    if (inspected.state === 'uncertain') {
      throw new Error(`交易结果仍未知：${inspected.reason}`);
    }
    const values = inspected.state === 'confirming' ? {
      status: 'confirming',
      replacement_tx_hash: row.tx_hash && row.tx_hash !== inspected.txHash ? inspected.txHash : null,
      block_number: Number(inspected.blockNumber),
    } : {};
    await supabaseAdmin.from('score_self_mint_orders')
      .update({ ...values, ...releaseLease() }).eq('id', row.id).eq('locked_by', owner);
    return { processed: 1, status: inspected.state };
  } catch (caught) {
    const message = redact(caught instanceof Error ? caught.message
      : (caught as { message?: string } | null)?.message ?? String(caught));
    if (isRpcOutage(caught)) {
      // 节点断线不是订单问题：保持原状态等下一轮，不让用户看到“人工核对”。
      await supabaseAdmin.from('score_self_mint_orders')
        .update({ last_error: message.slice(0, 2000), ...releaseLease() })
        .eq('id', row.id).eq('locked_by', owner);
      throw caught;
    }
    await supabaseAdmin.from('score_self_mint_orders').update({
      status: 'manual_review',
      failure_stage: 'reconcile',
      failure_code: 'CHAIN_STATE_MISMATCH',
      retryable: false,
      last_error: message.slice(0, 2000),
      ...releaseLease(),
    }).eq('id', row.id).eq('locked_by', owner);
    throw caught;
  }
}

export async function reconcileSelfMintOrder(orderId: string, userId: string) {
  const owner = randomUUID();
  const now = new Date();
  const { data, error } = await supabaseAdmin.from('score_self_mint_orders').update({
    locked_by: owner,
    lease_expires_at: new Date(now.getTime() + 5 * 60_000).toISOString(),
    last_reconciled_at: now.toISOString(),
    updated_at: now.toISOString(),
  }).eq('order_id', orderId).eq('user_id', userId)
    .or(RECONCILABLE)
    .or(`lease_expires_at.is.null,lease_expires_at.lt.${now.toISOString()}`)
    .select('*').maybeSingle();
  if (error) throw error;
  if (!data) return { processed: 0, status: 'busy' as const };
  return settleClaimedSelfMintOrder(data as SelfMintOrderRow, owner);
}
