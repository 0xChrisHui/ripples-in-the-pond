begin;

alter table public.arweave_upload_ledger add column upload_started_at timestamptz;

-- 历史占用无法区分是否已发送，保守保留并继续沿用原对账路径。
update public.arweave_upload_ledger
set upload_started_at = attempted_at
where kind = 'metadata' and state = 'uploading';

create or replace function public.start_wallet_recipe_metadata_upload(
  p_ledger_id uuid, p_queue_id uuid, p_owner uuid, p_content_sha256 text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_lease_expires_at timestamptz;
begin
  select q.lease_expires_at into v_lease_expires_at from public.wallet_recipe_queue q
  where q.id = p_queue_id and q.locked_by = p_owner
    and q.status = 'uploading_metadata' and q.metadata_upload_state = 'uploading'
    and q.metadata_ar_tx_id is null and q.metadata_sha256 = p_content_sha256
  for update;
  if not found or v_lease_expires_at <= clock_timestamp() then return false; end if;

  update public.arweave_upload_ledger l set upload_started_at = clock_timestamp(), updated_at = now()
  where l.id = p_ledger_id and l.queue_id = p_queue_id and l.kind = 'metadata'
    and l.state = 'uploading' and l.arweave_tx_id is null and l.content_sha256 = p_content_sha256
    and l.upload_started_at is null;
  return found;
end;
$$;

-- 领取、开始与撤销先锁同一队列行，开始上传和删除占用不能同时成功。
create or replace function public.cancel_unstarted_wallet_recipe_upload(
  p_ledger_id uuid, p_queue_id uuid, p_owner uuid, p_content_sha256 text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_lease_expires_at timestamptz;
begin
  select q.lease_expires_at into v_lease_expires_at from public.wallet_recipe_queue q
  where q.id = p_queue_id and q.locked_by = p_owner
    and q.status = 'uploading_metadata' and q.metadata_upload_state = 'uploading'
    and q.metadata_ar_tx_id is null and q.metadata_sha256 = p_content_sha256
  for update;
  if not found or v_lease_expires_at <= clock_timestamp() then return false; end if;

  delete from public.arweave_upload_ledger l
  where l.id = p_ledger_id and l.queue_id = p_queue_id and l.kind = 'metadata'
    and l.state = 'uploading' and l.arweave_tx_id is null and l.content_sha256 = p_content_sha256
    and l.upload_started_at is null;
  if not found then return false; end if;

  update public.wallet_recipe_queue q set metadata_upload_state = 'none', updated_at = now()
  where q.id = p_queue_id;
  return true;
end;
$$;

revoke all on function public.start_wallet_recipe_metadata_upload(uuid, uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.start_wallet_recipe_metadata_upload(uuid, uuid, uuid, text)
  to service_role;
revoke all on function public.cancel_unstarted_wallet_recipe_upload(uuid, uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.cancel_unstarted_wallet_recipe_upload(uuid, uuid, uuid, text)
  to service_role;

notify pgrst, 'reload schema';

commit;
