import { supabaseAdmin } from '@/src/lib/supabase';
import { requireSelfMintContext, selfMintErrorResponse } from '@/src/lib/self-mint/access';
import { redact } from '@/src/lib/score-pack/redact';
import { hasExpiredUnusedAuthorization } from '@/src/lib/self-mint/reconcile';

const ORDER_ID = /^0x[0-9a-f]{64}$/;

function unsafeRelease() {
  return Response.json({
    error: '上一次的签名可能还有效，约半小时后再来重新选择', code: 'UNSAFE_CLAIM_RELEASE',
  }, { status: 409 });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { orderId?: unknown; walletAddress?: unknown };
    const context = await requireSelfMintContext(request, body.walletAddress);
    if (typeof body.orderId !== 'string' || !ORDER_ID.test(body.orderId)) {
      return Response.json({ error: '订单编号无效', code: 'INVALID_ORDER' }, { status: 400 });
    }
    // 放弃前必须证明不会再有链上结果：从未签发过凭证，或凭证已过期且链上没有兑现。
    const { data: order, error: readError } = await supabaseAdmin.from('score_self_mint_orders')
      .select('chain_id, score_contract, order_id, voucher_deadline, status, send_attempted_at, tx_hash, failure_stage')
      .eq('user_id', context.userId).eq('order_id', body.orderId)
      .in('status', ['ready_to_sign', 'manual_review', 'expired', 'failed']).maybeSingle();
    if (readError) throw readError;
    if (!order) return unsafeRelease();
    const neverAuthorized = order.voucher_deadline === null && !order.send_attempted_at && !order.tx_hash;
    if (!neverAuthorized && !await hasExpiredUnusedAuthorization(order)) return unsafeRelease();
    const { error: expireError } = await supabaseAdmin.rpc('expire_score_self_mint_order', {
      p_order_id: body.orderId, p_deadline: order.voucher_deadline,
      p_failure_code: order.failure_stage === 'asset_upload' ? 'ASSET_FAILED' : 'AUTHORIZATION_EXPIRED',
    });
    if (expireError) {
      console.error('[self-mint-release]', redact(expireError.message));
      return unsafeRelease();
    }
    const { error } = await supabaseAdmin.rpc('release_score_self_mint_claim', {
      p_user_id: context.userId,
      p_order_id: body.orderId,
      p_reason: '凭证失效且链上未兑现，用户重新选择',
    });
    if (error) return unsafeRelease();
    return Response.json({ ok: true, status: 'released' });
  } catch (error) {
    return selfMintErrorResponse(error);
  }
}
