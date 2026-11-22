-- 已签发凭证的最大截止时间不得被乱序完成的请求缩短。

create or replace function public.issue_score_self_mint_authorization(
  p_user_id uuid, p_order_id text, p_digest text, p_uri_hash text,
  p_deadline bigint, p_authorizer text
)
returns public.score_self_mint_orders
language plpgsql security definer set search_path = '' as $$
declare v_order public.score_self_mint_orders%rowtype;
begin
  if p_digest !~ '^0x[0-9a-f]{64}$' or p_uri_hash !~ '^0x[0-9a-f]{64}$'
    or p_authorizer !~ '^0x[0-9a-f]{40}$' or p_deadline <= extract(epoch from now()) then
    raise exception 'INVALID_AUTHORIZATION';
  end if;
  update public.score_self_mint_orders set
    typed_data_digest = p_digest, uri_hash = p_uri_hash, voucher_deadline = p_deadline,
    authorizer_address = p_authorizer, authorization_issued_at = now(),
    status = 'ready_to_sign', failure_stage = null, failure_code = null,
    retryable = false, last_error = null, updated_at = now()
  where order_id = p_order_id and user_id = p_user_id
    and status in ('ready_to_sign', 'expired')
    and token_uri is not null and events_upload_state = 'verified'
    and package_upload_state = 'verified' and metadata_upload_state = 'verified'
    and (voucher_deadline is null or p_deadline >= voucher_deadline)
    and send_attempted_at is null and tx_hash is null
  returning * into v_order;
  if not found then raise exception 'ORDER_NOT_AUTHORIZABLE'; end if;
  return v_order;
end;
$$;
