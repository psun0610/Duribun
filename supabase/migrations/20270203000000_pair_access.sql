-- New accounts only. Avoid exposing dates through legacy profile projections.
create table duribun.birthdays (
  actor uuid primary key references public.profiles(id) on delete cascade,
  is_placeholder boolean not null default false,
  born date not null check (born >= date '1900-01-01' and isfinite(born))
);
alter table duribun.birthdays enable row level security;
revoke all on duribun.birthdays from public, anon, authenticated, service_role;
create function public.complete_pair_profile(p_name text, p_email text, p_avatar text, p_birth date)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null or p_birth is null or p_birth < date '1900-01-01' or
    p_birth > (clock_timestamp() at time zone 'Asia/Seoul')::date
    or p_name is null or length(btrim(p_name)) not between 1 and 20
    or p_email is null or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(p_email)>254 or (p_avatar is not null and (length(p_avatar)>2048 or p_avatar !~ '^https://'))
  then raise exception 'invalid input' using errcode='22023'; end if;
  insert into public.profiles(id,display_name,email,avatar_url)
    values(u,btrim(p_name),p_email,p_avatar) on conflict (id) do nothing;
  if found then insert into duribun.birthdays(actor,born) values (u,p_birth); end if;
  return true;
end $$;
revoke all on function public.complete_pair_profile(text,text,text,date) from public,anon,authenticated,service_role;
grant execute on function public.complete_pair_profile(text,text,text,date) to authenticated;

-- Extend only the already authorized active pair response. No year travels to the other browser.
do $guard$
declare old_body text:=pg_get_functiondef('duribun.pair_state(uuid)'::regprocedure);
  marker text:='''startedOn'',p.started_on,';
begin
  if strpos(old_body, marker)=0 or strpos(old_body,'birthDays')>0 then raise exception 'pair state definition changed';end if;
  execute replace(old_body,marker,marker||$insert$
    'birthDays', (select jsonb_build_object(
        'self',max(to_char(b.born,'MM-DD')) filter(where m.user_id=auth.uid()),
        'partner',max(to_char(b.born,'MM-DD')) filter(where m.user_id<>auth.uid()))
      from public.couple_members m join duribun.birthdays b on b.actor=m.user_id and not b.is_placeholder
      where m.couple_id=space_id),
$insert$);
end $guard$;

-- A distinct, private channel for ephemeral movement and presence. The journal
-- channel remains server-publish-only. Do not send text, photos or rewards here.
create function duribun.room_member(channel text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.couple_members m
    join public.couples c on c.id=m.couple_id
    where m.user_id=auth.uid() and c.status='active'
      and channel='pair-room:'||c.id::text and exists(
        select 1 from public.couple_members other where other.couple_id=c.id and other.user_id<>m.user_id))
$$;
revoke all on function duribun.room_member(text) from public,anon,authenticated,service_role;
grant execute on function duribun.room_member(text) to authenticated;
create policy room_subscribe on realtime.messages for select to authenticated
using (extension in ('broadcast','presence') and topic=(select realtime.topic())
  and (select duribun.room_member(realtime.topic())));
create policy room_send on realtime.messages for insert to authenticated
with check (extension in ('broadcast','presence') and topic=(select realtime.topic())
  and (select duribun.room_member(realtime.topic())));
create policy room_guard_read on realtime.messages as restrictive for select to authenticated
using ((topic not like 'pair-room:%' and coalesce((select realtime.topic()),'') not like 'pair-room:%')
  or (extension in ('broadcast','presence') and topic=(select realtime.topic()) and (select duribun.room_member(realtime.topic()))));
create policy room_guard_send on realtime.messages as restrictive for insert to authenticated
with check ((topic not like 'pair-room:%' and coalesce((select realtime.topic()),'') not like 'pair-room:%')
  or (extension in ('broadcast','presence') and topic=(select realtime.topic()) and (select duribun.room_member(realtime.topic()))));
create policy room_no_anon on realtime.messages as restrictive for all to anon
using (topic not like 'pair-room:%' and coalesce((select realtime.topic()),'') not like 'pair-room:%')
with check (topic not like 'pair-room:%' and coalesce((select realtime.topic()),'') not like 'pair-room:%');
create policy room_no_edit on realtime.messages as restrictive for update to authenticated
using (topic not like 'pair-room:%') with check (topic not like 'pair-room:%');
create policy room_no_delete on realtime.messages as restrictive for delete to authenticated
using (topic not like 'pair-room:%');
