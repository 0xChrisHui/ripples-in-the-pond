-- 同一坐标已由事务锁串行化，后续修订只走 UPDATE 触发器。

create or replace function public.publish_score_playback_snapshot(
  p_environment text,
  p_chain_id bigint,
  p_contract text,
  p_token_id bigint,
  p_queue_id uuid,
  p_schema_id text,
  p_original_token_uri text,
  p_metadata jsonb,
  p_events jsonb,
  p_sounds jsonb,
  p_resource_attestations jsonb,
  p_compatibility jsonb,
  p_content_sha256 text
) returns setof public.score_playback_snapshot_revisions
language plpgsql security definer set search_path = '' as $$
declare
  v_contract text := lower(p_contract);
  v_current_revision integer;
  v_next_revision integer;
  v_existing public.score_playback_snapshot_revisions%rowtype;
  v_inserted public.score_playback_snapshot_revisions%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(
    p_environment || ':' || p_chain_id::text || ':' || v_contract || ':' || p_token_id::text, 0
  ));
  select a.revision into v_current_revision
  from public.score_playback_snapshot_active a
  where a.environment = p_environment and a.chain_id = p_chain_id
    and a.contract = v_contract and a.token_id = p_token_id for update;

  select r.* into v_existing from public.score_playback_snapshot_revisions r
  where r.environment = p_environment and r.chain_id = p_chain_id
    and r.contract = v_contract and r.token_id = p_token_id
    and r.content_sha256 = p_content_sha256;
  if found then
    if (v_existing.queue_id, v_existing.schema_id, v_existing.original_token_uri,
      v_existing.metadata, v_existing.events, v_existing.sounds,
      v_existing.resource_attestations, v_existing.compatibility) is distinct from
      (p_queue_id, p_schema_id, p_original_token_uri, p_metadata, p_events, p_sounds,
      p_resource_attestations, p_compatibility) then
      raise exception 'SNAPSHOT_CONTENT_IDENTITY_CHANGED';
    end if;
    if v_current_revision is distinct from v_existing.revision then
      raise exception 'SNAPSHOT_REPLAY_IS_NOT_ACTIVE';
    end if;
    return next v_existing;
    return;
  end if;

  v_next_revision := coalesce(v_current_revision, 0) + 1;
  insert into public.score_playback_snapshot_revisions (
    environment, chain_id, contract, token_id, revision, queue_id, schema_id,
    original_token_uri, metadata, events, sounds, resource_attestations,
    compatibility, content_sha256, verified_at
  ) values (
    p_environment, p_chain_id, v_contract, p_token_id, v_next_revision, p_queue_id,
    p_schema_id, p_original_token_uri, p_metadata, p_events, p_sounds,
    p_resource_attestations, p_compatibility, p_content_sha256, now()
  ) returning * into v_inserted;

  if v_current_revision is null then
    insert into public.score_playback_snapshot_active (
      environment, chain_id, contract, token_id, revision
    ) values (p_environment, p_chain_id, v_contract, p_token_id, v_next_revision);
  else
    update public.score_playback_snapshot_active
    set revision = v_next_revision
    where environment = p_environment and chain_id = p_chain_id
      and contract = v_contract and token_id = p_token_id;
  end if;

  return next v_inserted;
end;
$$;
