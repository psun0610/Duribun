-- Compare the exact receipt so a stale browser cannot cancel a later request.
create function public.deletion_status(p_cancel timestamptz default null)
returns table (receipt timestamptz, processing boolean)
language plpgsql security definer set search_path='' as $$
declare subject uuid := auth.uid();
begin
  if subject is null then raise exception 'authentication required'; end if;
  if p_cancel is not null then
    delete from duribun.account_deletion_requests
      where user_id=subject and requested_at=p_cancel
        and processing_at is null and apple_revoked_at is null;
  end if;
  return query select requested_at, processing_at is not null or apple_revoked_at is not null
    from duribun.account_deletion_requests where user_id=subject;
end $$;
revoke all on function public.deletion_status(timestamptz) from public, anon;
grant execute on function public.deletion_status(timestamptz) to authenticated;

-- Only the DB operator can claim a specific, verified request before irreversible work.
create function duribun.claim_deletion(p_user uuid,p_receipt timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  update duribun.account_deletion_requests set processing_at=clock_timestamp()
   where user_id=p_user and requested_at=p_receipt and processing_at is null;
  return found;
end $$;
revoke all on function duribun.claim_deletion(uuid,timestamptz) from public, anon, authenticated;
