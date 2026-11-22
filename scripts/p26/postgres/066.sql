do $$
declare
  target text := '0x' || repeat('a',40);
  uri text := 'ar://' || repeat('M',43);
  first_time timestamptz;
  result integer;
begin
  select revision into strict result from public.publish_score_playback_snapshot(
    'development', 10, upper(target), 26066, null, 'ripples.score.playback.v1',
    uri, '{"revision":1}', '[]', '{}', '{}', null, repeat('1',64));
  assert result = 1, '首次发布应返回修订 1';
  assert (select revision = 1 from public.score_playback_snapshot_active
    where contract = target and token_id = 26066), '首版指针未建立';
  select revision, verified_at into strict result, first_time from public.publish_score_playback_snapshot(
    'development', 10, target, 26066, null, 'ripples.score.playback.v1',
    uri, '{"revision":2}', '[]', '{}', '{}', null, repeat('2',64));
  assert result = 2, '第二次发布应返回修订 2';
  assert (select revision = 2 from public.score_playback_snapshot_active
    where contract = target and token_id = 26066), '第二版指针未前进';

  assert (select revision = 2 and verified_at = first_time
    from public.publish_score_playback_snapshot(
      'development', 10, target, 26066, null, 'ripples.score.playback.v1',
      uri, '{"revision":2}', '[]', '{}', '{}', null, repeat('2',64))), '重复发布应复用原修订';

  begin
    perform public.publish_score_playback_snapshot(
      'development', 10, target, 26066, null, 'ripples.score.playback.v1',
      uri, '{"revision":1}', '[]', '{}', '{}', null, repeat('1',64));
    raise exception '旧修订重放应被拒绝';
  exception when raise_exception then
    if sqlerrm <> 'SNAPSHOT_REPLAY_IS_NOT_ACTIVE' then raise; end if;
  end;
  begin
    update public.score_playback_snapshot_active set revision = 1 where contract = target and token_id = 26066;
    raise exception '旧修订应被数据库触发器拒绝';
  exception when raise_exception then
    if sqlerrm <> 'SNAPSHOT_REVISION_MUST_ADVANCE_BY_ONE' then raise; end if;
  end;
  begin
    perform public.publish_score_playback_snapshot(
      'development', 10, target, 26066, null, 'ripples.score.playback.v1',
      uri, '{"revision":3}', '[]', '{}', '{}', null, repeat('2',64));
    raise exception '相同哈希的内容变更应被拒绝';
  exception when raise_exception then
    if sqlerrm <> 'SNAPSHOT_CONTENT_IDENTITY_CHANGED' then raise; end if;
  end;
end;
$$;
do $$
begin
  assert (select revision = 2 from public.score_playback_snapshot_active
    where token_id = 26066), '提交后活动指针应留在修订 2';
  assert (select count(*) = 2 from public.score_playback_snapshot_revisions
    where token_id = 26066), '提交后只应存在两条修订';
end;
$$;
select '通过 066 / R15：首版、第二版、同版重放、旧版拒绝、直接回退拒绝、内容身份校验。';
