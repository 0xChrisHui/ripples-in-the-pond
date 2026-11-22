-- 快照、参与者和可分发轮次必须同事务提交。
create or replace function public.publish_airdrop_round_from_score_holders(
  p_round integer, p_title text, p_score_contract text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_round_id uuid;
  v_wallets text[];
begin
  if p_score_contract is null or p_score_contract !~ '^0x[0-9a-f]{40}$' then
    raise exception 'INVALID_SCORE_CONTRACT';
  end if;

  select array_agg(distinct holders.address order by holders.address) into v_wallets
  from (
    select distinct on (e.token_id) lower(e.to_addr) as address
    from public.chain_events e
    where e.event_name = 'Transfer' and lower(e.contract) = p_score_contract
    order by e.token_id, e.block_number desc, e.log_index desc, e.id desc
  ) holders
  where holders.address <> '0x0000000000000000000000000000000000000000';

  if coalesce(cardinality(v_wallets), 0) = 0 then
    raise exception 'AIRDROP_HOLDER_SNAPSHOT_EMPTY';
  end if;
  insert into public.airdrop_rounds (round, title, status)
  values (p_round, p_title, 'draft') returning id into v_round_id;

  insert into public.airdrop_recipients (round_id, wallet_address, user_id)
  select v_round_id, wallets.address, matched.id
  from unnest(v_wallets) as wallets(address)
  left join lateral (
    select u.id from public.users u where lower(u.evm_address) = wallets.address order by u.id limit 1
  ) matched on true;

  update public.airdrop_rounds set status = 'ready' where id = v_round_id;
  return jsonb_build_object('id', v_round_id, 'wallets', v_wallets);
end;
$$;

revoke all on function public.publish_airdrop_round_from_score_holders(integer, text, text)
  from public, anon, authenticated;
grant execute on function public.publish_airdrop_round_from_score_holders(integer, text, text)
  to service_role;

notify pgrst, 'reload schema';
