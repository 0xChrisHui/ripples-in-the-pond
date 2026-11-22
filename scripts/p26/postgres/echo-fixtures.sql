insert into public.wallet_recipe_queue
  (id, chain_id, source_score_contract, origin_wallet_key, origin_wallet,
   eligibility, source_score_token_id, source_score_tx_hash, source_score_log_index,
   source_score_block, recipe_version, recipe, recipe_hash, status, locked_by, lease_expires_at)
select ('26068000-0000-0000-0000-' || lpad(n::text,12,'0'))::uuid,
  10, '0x' || repeat('c',40), '0x' || lpad(n::text,40,'0'), '0x' || lpad(n::text,40,'0'),
  'eligible', n, '0x' || lpad(n::text,64,'0'), n, 1, 1,
  repeat('A',36), repeat('f',64), 'uploading_metadata',
  '26068000-0000-0000-0000-000000000010', now() + interval '5 minutes'
from generate_series(1,6) n;

-- 068 应为迁移前已领取的账本占用保留防重传保护。
select ledger_id from public.claim_wallet_recipe_metadata_upload(
  '26068000-0000-0000-0000-000000000005', '26068000-0000-0000-0000-000000000010', repeat('5',64));
