-- 测试使用隔离库中的合成身份与资源登记数据。
begin;

insert into public.users (id, evm_address) values
  ('26000000-0000-0000-0000-000000000001', '0x' || lpad('1',40,'0')),
  ('26000000-0000-0000-0000-000000000002', '0x' || lpad('2',40,'0'));

insert into public.permanent_sound_sets
  (id, sounds_map_ar_tx_id, sounds_map_sha256, sounds_map_bytes, sounds_map_mime, key_count, verified_at)
values ('p26-sounds', repeat('S',43), repeat('a',64), 10, 'application/json', 33, now());
insert into public.permanent_decoders (id, ar_tx_id, sha256, bytes, mime, verified_at)
values ('p26-decoder', repeat('D',43), repeat('b',64), 10, 'text/html', now());
insert into public.permanent_core_active (sound_set_id, decoder_id) values ('p26-sounds', 'p26-decoder');

insert into public.tracks (title, week, audio_url, base_ar_tx_id, base_sha256, base_bytes, base_mime, base_verified_at)
select 'P26 专项曲目 ' || n, 260000 + n, '/p26-test.mp3', repeat('T',43), repeat('c',64), 10, 'audio/mpeg', now()
from generate_series(1,8) n;
insert into public.pending_scores (id, user_id, track_id, events_data, expires_at)
select ('26010000-0000-0000-0000-' || lpad((week-260000)::text,12,'0'))::uuid,
  '26000000-0000-0000-0000-000000000001', id, '[]', now() + interval '1 day'
from public.tracks where week between 260001 and 260008;
insert into public.score_covers (ar_tx_id) values (repeat('C',43));
insert into public.score_self_mint_token_counters (chain_id, score_contract, next_token_id)
values (11155111, '0x' || repeat('a',40), 100);
do $$
begin
  assert (select count(*) = 8 from public.pending_scores
    where user_id = '26000000-0000-0000-0000-000000000001'), '需要 8 首不同曲目的草稿';
end;
$$;

commit;
