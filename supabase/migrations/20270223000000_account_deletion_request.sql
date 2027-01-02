-- Private processing queue. Only the subject can submit/check their request.
create table duribun.account_deletion_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  apple_revoked_at timestamptz,
  processing_at timestamptz
);
alter table duribun.account_deletion_requests enable row level security;
revoke all on duribun.account_deletion_requests from public, anon, authenticated;

create function public.account_deletion_request(p_submit boolean default false)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare subject uuid := auth.uid();
begin
  if subject is null then raise exception 'authentication required'; end if;
  if p_submit then
    insert into duribun.account_deletion_requests(user_id) values(subject)
    on conflict(user_id) do nothing;
  end if;
  return (select requested_at from duribun.account_deletion_requests where user_id=subject);
end $$;
revoke all on function public.account_deletion_request(boolean) from public, anon;
grant execute on function public.account_deletion_request(boolean) to authenticated;
