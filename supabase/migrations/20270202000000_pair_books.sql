-- One active couple, two append-only books. No rows or photos from reviews.
-- Rollback: deploy the previous client. Keep the tables and lifecycle trigger
-- intact so photos remain private and retained through any reconnect grace.
create table duribun.pair_books (
  seq bigint generated always as identity primary key,
  id uuid not null unique,
  space uuid not null references public.couples on delete cascade,
  actor uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('diary','letter','print','frame')),
  entry jsonb not null,
  posted timestamptz not null default clock_timestamp(),
  opened boolean not null default false
);
create index pair_books_space on duribun.pair_books(space,kind,seq desc);
alter table duribun.pair_books enable row level security;
revoke all on duribun.pair_books from public, anon, authenticated;

-- A linked frame photo stays in the existing private storage cleanup outbox.
-- Only the seven-day purge may remove it. Restore cancels that deadline.
create function duribun.pair_books_expiry() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status is distinct from old.status then
    update duribun.files f set due=coalesce(new.delete_after,'infinity'::timestamptz)
      where f.space=new.id and f.path like 'pair-books/%' and f.staged_kind='framed';
  end if;
  return new;
end $$;
revoke all on function duribun.pair_books_expiry() from public, anon, authenticated;
create trigger pair_books_expiry after update of status on public.couples
  for each row execute function duribun.pair_books_expiry();

-- Only the authenticated server route supplies p_actor and validated content.
-- The active link is checked again here, under the same lock as disconnection.
create function public.pair_books(p_actor uuid,p_space uuid,p_op text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item duribun.pair_books;
  previous duribun.pair_books;
  token uuid:=(p_data->>'id')::uuid;
  photo uuid:=(p_data->>'photo')::uuid;
  object_name text;
  payload jsonb:=p_data->'entry';
  result jsonb:='{"ok":true}';
  invalid jsonb:='{"ok":false,"error":"invalid"}';
  stale jsonb:='{"ok":false,"error":"stale"}';
begin
  perform 1 from public.couples c join public.couple_members m on m.couple_id=c.id
    where c.id=p_space and c.status='active' and m.user_id=p_actor
      and exists(select 1 from public.couple_members b where b.couple_id=c.id and b.user_id<>p_actor)
    for update of c;
  if not found then return '{"ok":false,"error":"forbidden"}'; end if;
  if p_op='snapshot' then
    select * into previous from duribun.pair_books where space=p_space and kind='letter' order by seq desc limit 1;
    select * into item from duribun.pair_books where space=p_space and kind in ('print','frame') order by seq desc limit 1;
    return result || jsonb_build_object(
      'revision',coalesce((select max(seq) from duribun.pair_books where space=p_space),0),
      'letter',case when previous.id is not null then jsonb_build_object('id',previous.id,'from',
        case when previous.actor=p_actor then 0 else 1 end,'read',previous.opened,'lines',previous.entry) end,
      'frameId',item.id,'photo',item.entry->'photo',
      'album',coalesce((select jsonb_agg(d.entry order by d.seq desc) from (
        select distinct on (entry->>'photo') entry,seq from duribun.pair_books
        where space=p_space and kind in ('print','frame') and entry->>'photo' is not null
        order by entry->>'photo',seq desc) d),'[]'::jsonb),
      'pages',coalesce((select jsonb_agg(jsonb_build_object('id',id,'owner',
        case when actor=p_actor then 0 else 1 end,'date',(posted at time zone 'Asia/Seoul')::date) order by seq)
        from duribun.pair_books where space=p_space and kind='diary'),'[]'::jsonb));
  end if;
  if token is null then return invalid; end if;
  select * into item from duribun.pair_books where space=p_space and id=token;
  if p_op='page' and item.kind='diary' then return result || jsonb_build_object('entry',item.entry); end if;
  if p_op='photo' and item.kind='print' then
    return result || jsonb_build_object('path','pair-books/'||p_space||'/'||item.actor||'/'||token||'.webp');
  end if;
  if p_op='open' and item.kind='letter' and item.actor<>p_actor then
    update duribun.pair_books set opened=true where id=token;
    return result;
  end if;
  if p_op not in ('stage','print','frame','diary','letter') then return invalid; end if;
  if item.id is not null then
    if item.actor=p_actor and (item.kind=p_op or (p_op='stage' and item.kind='print')) then
      return result || '{"saved":true}'::jsonb;
    end if;
    return stale;
  end if;
  if p_op in ('stage','print','frame') then
    select * into previous from duribun.pair_books where space=p_space and kind in ('print','frame') order by seq desc limit 1;
    if previous.id is distinct from (p_data->>'base')::uuid then return stale; end if;
    object_name:='pair-books/'||p_space||'/'||p_actor||'/'||token||'.webp';
    if p_op='stage' then
      insert into duribun.files(path,space,due) values(object_name,p_space,clock_timestamp()+interval '1 hour')
        on conflict(path) do nothing;
      return result || jsonb_build_object('path',object_name);
    elsif p_op='print' then
      if not exists(select 1 from storage.objects where bucket_id='review-photos' and name=object_name)
        then return invalid; end if;
      update duribun.files set due='infinity',staged_kind='framed' where path=object_name and space=p_space
        and due>clock_timestamp() and staged_kind is null;
      if not found then return stale; end if;
      photo:=token;
    elsif photo is not null and not exists(
      select 1 from duribun.pair_books where id=photo and kind='print' and space=p_space) then return invalid;
    end if;
    payload:=coalesce(payload,'{}'::jsonb)||jsonb_build_object('photo',photo);
  elsif p_op='letter' then
    select * into previous from duribun.pair_books where space=p_space and kind='letter' order by seq desc limit 1;
    if previous.id is distinct from (p_data->>'base')::uuid or
        (previous.actor<>p_actor and not previous.opened) then return stale; end if;
    if jsonb_typeof(payload) is distinct from 'array' or jsonb_array_length(payload)=0 then return invalid; end if;
  elsif p_op='diary' then
    if jsonb_typeof(payload->'lines') is distinct from 'array' or
      jsonb_typeof(payload->'body') is distinct from 'string' or length(payload->>'body')>1000 then return invalid; end if;
  end if;
  if payload is null or octet_length(payload::text)>1000000 then return invalid; end if;
  insert into duribun.pair_books(id,space,actor,kind,entry) values(token,p_space,p_actor,p_op,payload);
  return result;
end $$;
revoke all on function public.pair_books(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.pair_books(uuid,uuid,text,jsonb) to service_role;
