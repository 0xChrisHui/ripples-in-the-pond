-- P29 D02 / D09：钱包确认时关页、凭证过期未用的 ETH 唱片订单可以恢复，不再永久占住录音。
-- 必须先于 P29 代码上线；旧代码也能处理本函数多返回的订单。

-- 1. 对账任务认领“已盖发送戳但一直没有回报哈希”的订单。给钱包确认留十分钟。
create or replace function public.claim_score_self_mint_reconcile_job(
  p_owner uuid, p_lease_minutes integer default 5
)
returns setof public.score_self_mint_orders
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.score_self_mint_orders
  where (status in ('submitted', 'confirming')
      or (status = 'manual_review' and send_attempted_at is not null)
      or (status = 'ready_to_sign' and send_attempted_at < now() - interval '10 minutes'))
    and (lease_expires_at is null or lease_expires_at < now())
  order by last_reconciled_at nulls first, created_at for update skip locked limit 1;
  if v_id is null then return; end if;
  return query update public.score_self_mint_orders set
    locked_by = p_owner, lease_expires_at = now() + make_interval(mins => p_lease_minutes),
    last_reconciled_at = now(), updated_at = now()
  where id = v_id returning *;
end;
$$;

-- 2. 服务端已在最终确认区块上证明“凭证过期且没有兑现”后，才调用本函数收口。
--    p_deadline 是证明时看到的凭证截止时间；期间若又签发了新凭证则拒绝。
create function public.expire_score_self_mint_order(
  p_order_id text, p_deadline bigint, p_failure_code text, p_owner uuid default null
)
returns public.score_self_mint_orders
language plpgsql security definer set search_path = '' as $$
declare v_order public.score_self_mint_orders%rowtype;
begin
  if p_failure_code not in ('AUTHORIZATION_EXPIRED', 'TX_REVERTED', 'ASSET_FAILED') then
    raise exception 'INVALID_EXPIRE_REASON';
  end if;
  select * into v_order from public.score_self_mint_orders where order_id = p_order_id for update;
  if not found
    or v_order.status not in ('ready_to_sign', 'submitted', 'confirming', 'manual_review', 'failed', 'expired')
    or v_order.voucher_deadline is distinct from p_deadline
    -- 对账任务必须仍持有租约；用户主动放弃时订单不能正被任务处理。
    or (p_owner is not null and (v_order.locked_by is distinct from p_owner or v_order.lease_expires_at <= now()))
    or (p_owner is null and v_order.lease_expires_at > now()) then
    raise exception 'EXPIRE_CONFLICT';
  end if;
  if p_deadline is null then
    -- 从未签发过凭证，链上不可能有结果；出现任何发送痕迹都说明数据异常，必须人工看。
    if v_order.send_attempted_at is not null or v_order.tx_hash is not null then
      raise exception 'EXPIRE_CONFLICT';
    end if;
  elsif p_deadline >= extract(epoch from now()) then
    raise exception 'AUTHORIZATION_STILL_VALID';
  end if;

  update public.score_self_mint_orders set
    -- 回滚或资料不全的订单只能重新选择铸造方式；资料齐全的可以直接重新签名。
    status = case when p_failure_code = 'AUTHORIZATION_EXPIRED' and token_uri is not null
      then 'expired' else 'failed' end,
    failed_tx_hash = coalesce(replacement_tx_hash, tx_hash, failed_tx_hash),
    tx_hash = null, replacement_tx_hash = null, block_number = null, send_attempted_at = null,
    release_verified_at = now(), failure_stage = 'released', failure_code = p_failure_code,
    retryable = true, last_error = null, locked_by = null, lease_expires_at = null, updated_at = now()
  where id = v_order.id returning * into v_order;
  update public.score_mint_claims set status = 'active', updated_at = now()
  where pending_score_id = v_order.pending_score_id and mode = 'eth_self_paid'
    and status = 'manual_review' and version = v_order.claim_version;
  return v_order;
end;
$$;

-- 3. 释放后给草稿留出重新选择的时间：订单卡住期间草稿的 24 小时可能已经走完。
create or replace function public.release_score_self_mint_claim(
  p_user_id uuid,
  p_order_id text,
  p_reason text
)
returns public.score_mint_claims
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.score_self_mint_orders%rowtype;
  v_claim public.score_mint_claims%rowtype;
begin
  if p_reason is null or length(trim(p_reason)) = 0 or length(p_reason) > 500 then
    raise exception 'INVALID_RELEASE_REASON';
  end if;
  select * into v_order from public.score_self_mint_orders
  where order_id = p_order_id and user_id = p_user_id for update;
  if not found or v_order.status not in ('expired', 'failed')
    or v_order.send_attempted_at is not null or v_order.tx_hash is not null
    or v_order.release_verified_at is null then
    raise exception 'UNSAFE_CLAIM_RELEASE';
  end if;

  update public.score_mint_claims set
    status = 'released', released_at = now(), release_reason = trim(p_reason), updated_at = now()
  where pending_score_id = v_order.pending_score_id
    and user_id = p_user_id and mode = 'eth_self_paid' and status = 'active'
    and version = v_order.claim_version
  returning * into v_claim;
  if not found then raise exception 'CLAIM_RELEASE_CONFLICT'; end if;
  -- 释放后的订单不得再签发凭证，否则同一录音会出现两条铸造路径。
  update public.score_self_mint_orders set status = 'failed', retryable = false,
    failure_code = 'RELEASED', updated_at = now() where id = v_order.id;
  update public.pending_scores set expires_at = greatest(expires_at, now() + interval '24 hours')
  where id = v_order.pending_score_id and status = 'draft';
  return v_claim;
end;
$$;

revoke all on function public.expire_score_self_mint_order(text, bigint, text, uuid)
  from public, anon, authenticated;
grant execute on function public.expire_score_self_mint_order(text, bigint, text, uuid) to service_role;
notify pgrst, 'reload schema';
