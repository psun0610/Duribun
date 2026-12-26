-- Requires Supabase Realtime private Broadcast (realtime.send and realtime.topic).
-- Clients subscribe to private channels only. Disable public access in Realtime settings.
-- Do not publish source tables, row images or receipt contents.
create function duribun.journal_member(channel text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.couple_members m
    where m.user_id = (select auth.uid()) and channel = 'journal:' || m.couple_id::text
  )
$$;
revoke all on function duribun.journal_member(text) from public,anon,authenticated;
grant execute on function duribun.journal_member(text) to authenticated;

-- The private schema remains outside the exposed API. The RLS expression
-- references the helper by OID, without granting access to the membership table.
-- Deliberately allow waiting/locked members to hear join and restore signals.
create policy journal_receive on realtime.messages for select to authenticated
using (
  extension = 'broadcast' and topic = (select realtime.topic())
  and (select duribun.journal_member(realtime.topic()))
);

-- Existing permissive policies for other channels must not grant access to
-- journal topics. Restrict both the requested channel and the actual row.
create policy journal_isolate on realtime.messages as restrictive for select to authenticated
using (
  (topic not like 'journal:%' and coalesce((select realtime.topic()),'') not like 'journal:%')
  or (extension = 'broadcast' and topic = (select realtime.topic())
      and (select duribun.journal_member(realtime.topic())))
);
create policy journal_no_anonymous on realtime.messages as restrictive for select to anon
using (topic not like 'journal:%' and coalesce((select realtime.topic()),'') not like 'journal:%');
create policy journal_no_publish on realtime.messages as restrictive for insert to anon,authenticated
with check (topic not like 'journal:%' and coalesce((select realtime.topic()),'') not like 'journal:%');
create policy journal_no_edit on realtime.messages as restrictive for update to anon,authenticated
using (topic not like 'journal:%') with check (topic not like 'journal:%');
create policy journal_no_delete on realtime.messages as restrictive for delete to anon,authenticated
using (topic not like 'journal:%');

-- public.v2 writes one receipt per successful mutation in the same transaction.
-- Failed requests, idempotent replays, rolled back writes and staged files do
-- not emit. The final removal/undo may have no id, requiring a list refresh.
create function duribun.broadcast_journal()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  space_id uuid;
  journal_target uuid;
  kind text := 'state';
begin
  if tg_table_name = 'receipts' then
    space_id := new.space;
    case new.action
      when 'create','join','disconnect','restore' then null;
      when 'register','updatePlace','addPhoto','deletePhoto' then
        journal_target := (new.result->>'id')::uuid;
        kind := case when exists (
          select from public.couple_places p where p.id=journal_target and p.couple_id=space_id and p.kind='candidate'
        ) then 'picks' else 'places' end;
      when 'interest' then
        kind := 'picks';
        journal_target := (new.result->>'id')::uuid;
      when 'visit','undo' then
        kind := 'places';
        journal_target := (new.result->>'id')::uuid;
      when 'review','deleteReview' then
        kind := 'reviews';
        journal_target := (new.result->>'id')::uuid;
      else return null;
    end case;
  elsif tg_table_name = 'profiles' then
    -- Also covers direct self edits, not just profile mutations via public.v2.
    select m.couple_id into space_id from public.couple_members m
      join public.couples c on c.id=m.couple_id
      where m.user_id=new.id and c.status='active';
  elsif tg_table_name = 'couples' then
    -- Invitation cancellation and final cleanup delete their receipts.
    space_id := old.id;
  end if;
  if space_id is not null then
    perform realtime.send(
      jsonb_strip_nulls(jsonb_build_object('kind',kind,'id',journal_target)),
      'changed', 'journal:' || space_id::text, true
    );
  end if;
  return null;
exception when others then
  -- Realtime is best effort. Never lose a journal write because of an outage.
  raise warning 'journal broadcast unavailable (SQLSTATE %)', sqlstate;
  return null;
end $$;
revoke all on function duribun.broadcast_journal() from public,anon,authenticated,service_role;

create trigger journal_receipt after insert on duribun.receipts
  for each row execute function duribun.broadcast_journal();
create trigger journal_profile after update of display_name,avatar_url on public.profiles
  for each row when (old.display_name is distinct from new.display_name or old.avatar_url is distinct from new.avatar_url)
  execute function duribun.broadcast_journal();
create trigger journal_deleted after delete on public.couples
  for each row execute function duribun.broadcast_journal();
