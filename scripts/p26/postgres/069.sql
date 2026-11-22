insert into public.chain_events
  (chain_id, contract, event_name, tx_hash, log_index, block_number, from_addr, to_addr, token_id)
select 10, '0x' || repeat('e',40), 'Transfer', '0x' || lpad(seq::text,64,'0'), log_index, block_number,
  '0x' || repeat('0',40), '0x' || lpad(wallet::text,40,'0'), token
from (values (1,1,1,0,9), (2,1,2,0,8), (3,1,2,1,1), (4,2,2,0,3),
  (5,3,3,0,5), (6,3,4,0,0), (7,4,4,0,1)) as e(seq,token,block_number,log_index,wallet);

-- 在名单已插入但轮次尚未就绪的实际写入点制造故障。
create schema p26_airdrop_test;
create function p26_airdrop_test.fail_before_ready() returns trigger language plpgsql as $$
begin
  if new.round = 260692 and new.status = 'ready' then
    assert old.status = 'draft', '故障注入点的轮次应为 draft';
    assert (select count(*) = 2 from public.airdrop_recipients where round_id = new.id),
      '注入故障之前应已写入完整接收名单';
    raise exception 'P26_INJECTED_READY_WRITE_FAILURE round_id=%', new.id;
  end if;
  return new;
end;
$$;
create trigger p26_fail_before_ready before update of status on public.airdrop_rounds
for each row execute function p26_airdrop_test.fail_before_ready();

set role service_role;
select public.publish_airdrop_round_from_score_holders(260691, 'P26 成功轮次', '0x' || repeat('e',40));
reset role;

do $$
declare
  target text := '0x' || repeat('e',40);
  failed_id uuid;
  msg text;
begin
  begin
    perform public.publish_airdrop_round_from_score_holders(260692, 'P26 故障轮次', target);
    raise exception '故障轮次应失败';
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg not like 'P26_INJECTED_READY_WRITE_FAILURE round_id=%' then raise; end if;
    failed_id := split_part(msg, '=', 2)::uuid;
  end;
  assert not exists (select 1 from public.airdrop_rounds where id = failed_id or round = 260692),
    '写入失败留下轮次';
  assert not exists (select 1 from public.airdrop_recipients where round_id = failed_id),
    '写入失败留下接收名单';
  begin
    perform public.publish_airdrop_round_from_score_holders(260693, 'P26 空名单', '0x' || repeat('d',40));
    raise exception '空名单轮次应失败';
  exception when raise_exception then
    if sqlerrm <> 'AIRDROP_HOLDER_SNAPSHOT_EMPTY' then raise; end if;
  end;
end;
$$;

do $$
declare
  success_id uuid;
begin
  select id into strict success_id from public.airdrop_rounds where round = 260691 and status = 'ready';
  assert (select array_agg(wallet_address order by wallet_address) = array[
    '0x' || lpad('1',40,'0'), '0x' || lpad('3',40,'0')]
    from public.airdrop_recipients where round_id = success_id), '最终名单应按最新 Transfer 去重并排除销毁地址';
  assert (select user_id = '26000000-0000-0000-0000-000000000001'
    from public.airdrop_recipients where round_id = success_id and wallet_address = '0x' || lpad('1',40,'0')),
    '已注册钱包应关联用户';
  assert (select user_id is null from public.airdrop_recipients
    where round_id = success_id and wallet_address = '0x' || lpad('3',40,'0')), '站外钱包应保留';
  assert (select count(*) = 1 from public.airdrop_rounds where round between 260691 and 260693),
    '提交后只应保留成功轮次';
  assert (select count(*) = 2 from public.airdrop_recipients), '提交后只应保留成功轮次的名单';
end;
$$;
drop trigger p26_fail_before_ready on public.airdrop_rounds;
drop function p26_airdrop_test.fail_before_ready();
drop schema p26_airdrop_test;
select '通过 069 / R11：完整名单与 ready 轮次提交；注入状态写入失败后，轮次与名单一并回滚；空名单拒绝。';
