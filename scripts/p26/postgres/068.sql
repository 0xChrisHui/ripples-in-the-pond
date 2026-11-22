do $$
declare
  job1 uuid := '26068000-0000-0000-0000-000000000001';
  job2 uuid := '26068000-0000-0000-0000-000000000002';
  job3 uuid := '26068000-0000-0000-0000-000000000003';
  job5 uuid := '26068000-0000-0000-0000-000000000005';
  owner_id uuid := '26068000-0000-0000-0000-000000000010';
  wrong_owner uuid := '26068000-0000-0000-0000-000000000011';
  ledger1 uuid;
  ledger2 uuid;
  ledger3 uuid;
  ledger5 uuid;
  reclaimed uuid;
  can_claim boolean;
begin
  assert not has_function_privilege('anon',
    'public.start_wallet_recipe_metadata_upload(uuid,uuid,uuid,text)', 'EXECUTE');
  assert not has_function_privilege('authenticated',
    'public.cancel_unstarted_wallet_recipe_upload(uuid,uuid,uuid,text)', 'EXECUTE');
  assert has_function_privilege('service_role',
    'public.start_wallet_recipe_metadata_upload(uuid,uuid,uuid,text)', 'EXECUTE');

  select ledger_id, claimed into strict ledger1, can_claim
    from public.claim_wallet_recipe_metadata_upload(job1, owner_id, repeat('1',64));
  assert can_claim, '新上传应可领取';
  assert not public.cancel_unstarted_wallet_recipe_upload(ledger1, job1, wrong_owner, repeat('1',64)),
    '错误租约不能撤销';
  assert not public.cancel_unstarted_wallet_recipe_upload(ledger1, job1, owner_id, repeat('2',64)),
    '错误内容哈希不能撤销';
  assert not public.start_wallet_recipe_metadata_upload(ledger1, job1, wrong_owner, repeat('1',64)),
    '错误租约不能开始';
  assert public.cancel_unstarted_wallet_recipe_upload(ledger1, job1, owner_id, repeat('1',64));
  assert not exists (select 1 from public.arweave_upload_ledger where id = ledger1), '撤销后占用应删除';
  assert (select metadata_upload_state = 'none' and status = 'uploading_metadata'
    and locked_by = owner_id and metadata_sha256 = repeat('1',64) and metadata_ar_tx_id is null
    from public.wallet_recipe_queue where id = job1), '撤销应同步恢复队列并保留内容身份和租约';
  select ledger_id, claimed into strict reclaimed, can_claim
    from public.claim_wallet_recipe_metadata_upload(job1, owner_id, repeat('1',64));
  assert can_claim and reclaimed <> ledger1, '撤销后应可重新领取新占用';

  select ledger_id into strict ledger2
    from public.claim_wallet_recipe_metadata_upload(job2, owner_id, repeat('2',64));
  assert public.start_wallet_recipe_metadata_upload(ledger2, job2, owner_id, repeat('2',64));
  assert not public.start_wallet_recipe_metadata_upload(ledger2, job2, owner_id, repeat('2',64)),
    '不能重复开始同一上传';
  assert not public.cancel_unstarted_wallet_recipe_upload(ledger2, job2, owner_id, repeat('2',64)),
    '已经开始且交易编号仍为空，撤销必须被拒绝';
  assert (select upload_started_at is not null and state = 'uploading' and arweave_tx_id is null
    from public.arweave_upload_ledger where id = ledger2), '拒绝撤销应保留已开始账本';
  assert (select metadata_upload_state = 'uploading' from public.wallet_recipe_queue where id = job2);
  perform public.advance_wallet_recipe_metadata_upload(ledger2, job2, owner_id, 'uploaded', repeat('T',43));
  assert not public.cancel_unstarted_wallet_recipe_upload(ledger2, job2, owner_id, repeat('2',64)),
    '已获得交易编号的上传不能撤销';
  assert (select state = 'uploaded' and arweave_tx_id = repeat('T',43)
    from public.arweave_upload_ledger where id = ledger2), '正常上传仍应可推进';

  select ledger_id into strict ledger3
    from public.claim_wallet_recipe_metadata_upload(job3, owner_id, repeat('3',64));
  update public.wallet_recipe_queue set lease_expires_at = clock_timestamp() - interval '1 second' where id = job3;
  assert not public.cancel_unstarted_wallet_recipe_upload(ledger3, job3, owner_id, repeat('3',64)),
    '过期租约不能撤销';
  assert not public.start_wallet_recipe_metadata_upload(ledger3, job3, owner_id, repeat('3',64)),
    '过期租约不能开始';
  assert (select state = 'uploading' and upload_started_at is null
    from public.arweave_upload_ledger where id = ledger3);

  select id into strict ledger5 from public.arweave_upload_ledger where queue_id = job5;
  assert (select upload_started_at = attempted_at from public.arweave_upload_ledger where id = ledger5),
    '迁移前已有的上传应保守视为开始';
  assert not public.cancel_unstarted_wallet_recipe_upload(ledger5, job5, owner_id, repeat('5',64)),
    '不确定是否已经开始的历史占用不得撤销';
end;
$$;
select '通过 068 / R34：未开始撤销同步、重新领取、错误/过期租约拒绝、已开始/上传完成拒绝、迁移前占用保护。';
