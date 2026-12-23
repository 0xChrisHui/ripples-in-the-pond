-- P29 迁移 070–072 专项：只在隔离 PostgreSQL 执行，整段回滚，不留数据。
begin;
create function pg_temp.fails(p_sql text, p_expected text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if sqlerrm like p_expected || '%' then return; end if;
    raise exception '期望 %，实际 %：%', p_expected, sqlerrm, p_sql;
  end;
  raise exception '期望失败 %，却成功了：%', p_expected, p_sql;
end $$;
create function pg_temp.ord(n integer) returns text language sql as $$ select '0x' || lpad((29000000 + n)::text, 64, '0') $$;
create function pg_temp.draft(n integer) returns uuid language sql as
$$ select ('29010000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

insert into public.users (id, evm_address) values ('29000000-0000-0000-0000-000000000001', '0x' || repeat('9',40));
insert into public.tracks (title, week, audio_url, base_ar_tx_id, base_sha256, base_bytes, base_mime, base_verified_at)
select 'P29 专项 ' || n, 290000 + n, '/p29.mp3', repeat('T',43), repeat('c',64), 10, 'audio/mpeg', now() from generate_series(1,5) n;
insert into public.pending_scores (id, user_id, track_id, events_data, expires_at)
select pg_temp.draft(week - 290000), '29000000-0000-0000-0000-000000000001', id, '[]', now() + interval '1 day'
from public.tracks where week between 290001 and 290005;

create function pg_temp.prepare(n integer) returns void language sql as $$
  select public.prepare_score_self_mint_order('29000000-0000-0000-0000-000000000001', pg_temp.draft(n),
    11155111, '0x' || repeat('a',40), '0x' || repeat('9',40), pg_temp.ord(n)) $$;
create function pg_temp.ready(n integer, p_deadline bigint) returns void language sql as $$
  update public.score_self_mint_orders set status = 'ready_to_sign',
    events_upload_state='verified', events_ar_tx_id=repeat('E',43), events_sha256=repeat('e',64), events_bytes=1,
    events_mime='application/json', events_verified_at=now(),
    package_upload_state='verified', package_ar_tx_id=repeat('P',43), package_sha256=repeat('f',64), package_bytes=1,
    package_mime='application/json', package_verified_at=now(),
    metadata_upload_state='verified', metadata_ar_tx_id=repeat('M',43), metadata_sha256=repeat('a',64), metadata_bytes=1,
    metadata_mime='application/json', metadata_verified_at=now(), token_uri='ar://' || repeat('M',43),
    voucher_deadline=p_deadline where order_id = pg_temp.ord(n) $$;

-- 072：过期超过十分钟的草稿不能进入铸造；十分钟内宽限。
update public.pending_scores set expires_at = now() - interval '11 minutes' where id = pg_temp.draft(5);
select pg_temp.fails('select pg_temp.prepare(5)', 'INVALID_SCORE');
update public.pending_scores set expires_at = now() - interval '5 minutes' where id = pg_temp.draft(5);
select pg_temp.prepare(5);

-- 070：钱包确认时关页。十分钟内不认领，之后认领，过期未用收口为可重签。
select pg_temp.prepare(1);
select pg_temp.ready(1, extract(epoch from now())::bigint - 60);
update public.score_self_mint_orders set send_attempted_at = now() - interval '5 minutes' where order_id = pg_temp.ord(1);
do $$ begin assert (select count(*) from public.claim_score_self_mint_reconcile_job(gen_random_uuid())) = 0, '十分钟内不应认领'; end $$;
update public.score_self_mint_orders set send_attempted_at = now() - interval '11 minutes' where order_id = pg_temp.ord(1);
do $$ begin assert (select order_id from public.claim_score_self_mint_reconcile_job('29000000-0000-0000-0000-0000000000aa')) = pg_temp.ord(1), '应认领关页订单'; end $$;
select pg_temp.fails(format('select public.expire_score_self_mint_order(%L, %s, %L)', pg_temp.ord(1),
  (select voucher_deadline from public.score_self_mint_orders where order_id = pg_temp.ord(1)), 'AUTHORIZATION_EXPIRED'), 'EXPIRE_CONFLICT');
select pg_temp.fails(format('select public.expire_score_self_mint_order(%L, 5, %L, %L)', pg_temp.ord(1),
  'AUTHORIZATION_EXPIRED', '29000000-0000-0000-0000-0000000000aa'), 'EXPIRE_CONFLICT');
do $$ declare o public.score_self_mint_orders; begin
  o := public.expire_score_self_mint_order(pg_temp.ord(1),
    (select voucher_deadline from public.score_self_mint_orders where order_id = pg_temp.ord(1)),
    'AUTHORIZATION_EXPIRED', '29000000-0000-0000-0000-0000000000aa');
  assert o.status = 'expired' and o.send_attempted_at is null and o.locked_by is null and o.release_verified_at is not null, '应可重签';
end $$;
-- 重新签发新凭证后，旧证明不得再收口。
select public.issue_score_self_mint_authorization('29000000-0000-0000-0000-000000000001', pg_temp.ord(1),
  pg_temp.ord(901), pg_temp.ord(902), extract(epoch from now())::bigint + 600, '0x' || repeat('a',40));
select pg_temp.fails(format('select public.expire_score_self_mint_order(%L, %s, %L)', pg_temp.ord(1),
  (select voucher_deadline from public.score_self_mint_orders where order_id = pg_temp.ord(1)), 'AUTHORIZATION_EXPIRED'), 'AUTHORIZATION_STILL_VALID');

-- 070：回滚订单只能重选；转人工的占用恢复；放弃后不能再签名，草稿延长，且能改走别的路。
select pg_temp.prepare(2);
select pg_temp.ready(2, extract(epoch from now())::bigint - 60);
update public.score_self_mint_orders set status = 'manual_review', tx_hash = pg_temp.ord(903),
  send_attempted_at = now() - interval '1 hour' where order_id = pg_temp.ord(2);
update public.score_mint_claims set status = 'manual_review' where pending_score_id = pg_temp.draft(2);
update public.pending_scores set expires_at = now() - interval '1 hour' where id = pg_temp.draft(2);
select pg_temp.fails(format('select public.release_score_self_mint_claim(%L, %L, %L)',
  '29000000-0000-0000-0000-000000000001', pg_temp.ord(2), '放弃'), 'UNSAFE_CLAIM_RELEASE');
do $$ declare o public.score_self_mint_orders; c public.score_mint_claims; begin
  o := public.expire_score_self_mint_order(pg_temp.ord(2),
    (select voucher_deadline from public.score_self_mint_orders where order_id = pg_temp.ord(2)), 'TX_REVERTED');
  assert o.status = 'failed' and o.failed_tx_hash = pg_temp.ord(903) and o.tx_hash is null, '回滚应失败并保留哈希';
  c := public.release_score_self_mint_claim('29000000-0000-0000-0000-000000000001', pg_temp.ord(2), '放弃');
  assert c.status = 'released', '应释放';
  assert (select status = 'failed' and not retryable from public.score_self_mint_orders where order_id = pg_temp.ord(2)), '释放后不可再签';
  assert (select expires_at > now() + interval '23 hours' from public.pending_scores where id = pg_temp.draft(2)), '草稿应延长';
end $$;
select pg_temp.fails(format('select public.issue_score_self_mint_authorization(%L, %L, %L, %L, %s, %L)',
  '29000000-0000-0000-0000-000000000001', pg_temp.ord(2), pg_temp.ord(904), pg_temp.ord(905),
  extract(epoch from now())::bigint + 600, '0x' || repeat('a',40)), 'ORDER_NOT_AUTHORIZABLE');

-- 070：资料上传失败且从未签发凭证的订单可以直接收口；有发送痕迹则拒绝。
select pg_temp.prepare(3);
update public.score_self_mint_orders set status = 'manual_review' where order_id = pg_temp.ord(3);
do $$ begin assert (public.expire_score_self_mint_order(pg_temp.ord(3), null, 'ASSET_FAILED')).status = 'failed', '素材失败应可放弃'; end $$;
update public.score_self_mint_orders set send_attempted_at = now() where order_id = pg_temp.ord(3);
select pg_temp.fails(format('select public.expire_score_self_mint_order(%L, null, %L)', pg_temp.ord(3), 'ASSET_FAILED'), 'EXPIRE_CONFLICT');

-- 071：原曲订单公平轮转；过期释放后同钱包同曲可再建单。
create function pg_temp.material(n integer, p_status text, p_token integer) returns void language sql as $$
  insert into public.material_mint_orders (order_id,user_id,request_key,track_id,chain_id,contract_address,token_id,
    recipient_address,catalog_revision,metadata_uri,uri_hash,status,current_digest,confirmed_at,created_at,updated_at)
  select pg_temp.ord(n), '29000000-0000-0000-0000-000000000001', 'p29-' || n, id, 1, '0x' || repeat('b',40), p_token::text,
    '0x' || repeat('9',40), repeat('a',64), 'ar://' || repeat('M',43), pg_temp.ord(n), p_status, pg_temp.ord(n),
    case when p_status = 'success' then now() - interval '2 hours' end, now() - interval '3 hours', now() - make_interval(mins => 100 - (n % 100))
  from public.tracks where week = 290001 $$;
select pg_temp.material(701, 'unknown', 1), pg_temp.material(702, 'submitted', 2), pg_temp.material(703, 'success', 3);
insert into public.material_mint_attempts (digest, order_id, deadline, authorizer, send_attempted_at) values
  (pg_temp.ord(701), pg_temp.ord(701), extract(epoch from now())::bigint - 60, '0x' || repeat('a',40), now());
do $$ declare v integer; begin
  assert (select order_id from public.lease_material_orders('w1', 1)) = pg_temp.ord(701), '最久未核对的在前';
  assert (select order_id from public.lease_material_orders('w1', 1)) = pg_temp.ord(702), '第二单不能被饿死';
  assert (select order_id from public.lease_material_orders('w1', 1)) = pg_temp.ord(703), '成功单最后复核';
  assert (select count(*) from public.lease_material_orders('w1', 5)) = 0, '已租用不重复领取';
  select version into v from public.material_mint_orders where order_id = pg_temp.ord(701);
  perform pg_temp.fails(format('select public.expire_material_order(%L,%L,%s,%s)', pg_temp.ord(701), 'w2', v,
    extract(epoch from now())::bigint - 60), 'LEASE_OR_VERSION_CONFLICT');
  perform public.expire_material_order(pg_temp.ord(701), 'w1', v, extract(epoch from now())::bigint - 60);
  assert (select status = 'reverted' and tx_hash is null from public.material_mint_orders where order_id = pg_temp.ord(701)), '应释放占用';
end $$;
select pg_temp.material(704, 'prepared', 1);

-- 072：清理只改状态，不删草稿；已进入铸造的草稿不动。
insert into public.jwt_blacklist (jti, expires_at) values ('p29-old', now() - interval '1 day'), ('p29-live', now() + interval '1 day');
update public.pending_scores set expires_at = now() - interval '2 days' where id in (pg_temp.draft(4), pg_temp.draft(5));
select public.cleanup_expired_records();
do $$ begin
  assert (select status from public.pending_scores where id = pg_temp.draft(4)) = 'expired', '过期草稿应改状态';
  assert (select status from public.pending_scores where id = pg_temp.draft(5)) = 'draft', '已占用草稿不动';
  assert (select array_agg(jti) from public.jwt_blacklist where jti like 'p29-%') = array['p29-live'], '只清过期黑名单';
  assert not has_function_privilege('anon', 'public.cleanup_expired_records()', 'execute')
    and not has_function_privilege('anon', 'public.expire_material_order(text,text,integer,bigint)', 'execute')
    and not has_function_privilege('anon', 'public.expire_score_self_mint_order(text,bigint,text,uuid)', 'execute'), '匿名用户不得调用';
end $$;
rollback;
\echo 通过 070 / 071 / 072 专项
