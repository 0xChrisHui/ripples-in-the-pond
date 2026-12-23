-- P29 D18：过期草稿不能再进入铸造；过期草稿与登录黑名单定期收拾。

-- OP 与 ETH 两条铸造路径都先登记 claim，在这里统一检查，不必重写两个入队函数。
create function public.require_live_draft_for_claim() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status = 'released')
    -- 十分钟宽限：用户在到期前点下铸造，不因排队或时钟偏差被拒。
    and exists (select 1 from public.pending_scores p
      where p.id = new.pending_score_id and p.expires_at < now() - interval '10 minutes') then
    raise exception 'INVALID_SCORE: pending_score expired (id=%)', new.pending_score_id;
  end if;
  return new;
end;
$$;
create trigger score_mint_claim_requires_live_draft before insert or update of status
on public.score_mint_claims for each row execute function public.require_live_draft_for_claim();

-- 草稿只改状态不删除（项目规则）；黑名单里的令牌过期后本就无效，可以删除。
create function public.cleanup_expired_records() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_drafts integer; v_tokens integer;
begin
  update public.pending_scores p set status = 'expired'
  where p.status = 'draft' and p.expires_at < now() - interval '1 day'
    and not exists (select 1 from public.score_mint_claims c
      where c.pending_score_id = p.id and c.status <> 'released')
    and not exists (select 1 from public.score_nft_queue q where q.pending_score_id = p.id);
  get diagnostics v_drafts = row_count;
  delete from public.jwt_blacklist where expires_at < now();
  get diagnostics v_tokens = row_count;
  return jsonb_build_object('drafts', v_drafts, 'tokens', v_tokens);
end;
$$;
revoke all on function public.cleanup_expired_records(), public.require_live_draft_for_claim()
  from public, anon, authenticated;
grant execute on function public.cleanup_expired_records() to service_role;
notify pgrst, 'reload schema';
