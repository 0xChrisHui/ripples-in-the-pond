do $$
declare
  queue_id uuid := '26068000-0000-0000-0000-000000000001';
  owner_id uuid := '26068000-0000-0000-0000-000000000010';
  content_hash text := repeat('1',64);
  ledger uuid;
  cancelled boolean;
begin
  select ledger_id into strict ledger from public.claim_wallet_recipe_metadata_upload(queue_id, owner_id, content_hash);
  -- 外部上传刚启动时，旧调用路径不会执行任何 SQL，也尚未获得交易编号。
  assert (select state = 'uploading' and arweave_tx_id is null
    from public.arweave_upload_ledger where id = ledger);
  cancelled := public.cancel_unstarted_wallet_recipe_upload(ledger, queue_id, owner_id, content_hash);
  raise notice 'P26 original 068 after simulated upload entry: cancelled=%', cancelled;
  assert not cancelled, 'started upload must refuse cancellation before txid is known';
end;
$$;