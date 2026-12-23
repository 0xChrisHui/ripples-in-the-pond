-- P29 D03 / D08：ETH 原曲对账公平轮转；凭证过期未用的订单释放占用，钱包可以再次铸造这首。
-- 必须先于 P29 代码上线。

create or replace function public.lease_material_orders(p_worker text, p_limit integer default 10)
returns setof public.material_mint_orders language sql security definer set search_path=public,pg_temp as $$
  with picked as (
    select order_id from material_mint_orders
    where (status in ('sending','unknown','submitted','confirming')
        -- 成功单只为发现链重组而复核，每小时一次足够。
        or (status='success' and confirmed_at>now()-interval '24 hours' and updated_at<now()-interval '1 hour'))
      and (lease_until is null or lease_until<now())
    order by (status='success'), updated_at for update skip locked limit least(greatest(p_limit,1),20)
  ) update material_mint_orders m set lease_owner=p_worker,lease_until=now()+interval '90 seconds',
    -- 领取即排到队尾：核对抛错的订单不能一直占着队首。
    updated_at=now()
  from picked where m.order_id=picked.order_id returning m.*;
$$;
revoke all on function public.lease_material_orders(text,integer) from public,anon,authenticated;
grant execute on function public.lease_material_orders(text,integer) to service_role;

-- 服务端已在最终确认区块上证明：全部已签凭证都过期，且链上没有兑现。
create function public.expire_material_order(p_order_id text,p_worker text,p_version integer,p_max_deadline bigint)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if p_max_deadline is null or p_max_deadline>=extract(epoch from now()) then raise exception 'AUTHORIZATION_STILL_VALID'; end if;
  -- reverted 是既有的“可重新签发”状态，也不计入每钱包每首一次的占用。
  update material_mint_orders set status='reverted',error_kind='authorization_expired',current_digest=null,
    tx_hash=null,scan_cursor=null,lease_owner=null,lease_until=null,updated_at=now(),version=version+1
    where order_id=p_order_id and lease_owner=p_worker and version=p_version and lease_until>now()
      and status in ('sending','unknown','submitted','confirming')
      and (select max(deadline) from material_mint_attempts where order_id=p_order_id)=p_max_deadline;
  if not found then raise exception 'LEASE_OR_VERSION_CONFLICT'; end if;
end $$;
revoke all on function public.expire_material_order(text,text,integer,bigint) from public,anon,authenticated;
grant execute on function public.expire_material_order(text,text,integer,bigint) to service_role;
notify pgrst, 'reload schema';
