-- Shared XP. Only authenticated public.v2 calls holding the couple lock can
-- mutate these rows. Tokens already serialized by v2 remain the retry boundary.
create table duribun.growth_book (
  space uuid primary key references public.couples(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  cherry boolean not null default false,
  item text not null default 'none' check (item in ('none','cherry','clover','sticker','tiara')),
  pose text not null default 'none' check (pose in ('none','wave','special')),
  revision integer not null default 0
);

-- Keep zero-point activity too: an edit or re-registration next week must
-- not turn an exhausted allowance into a new award. No names or coordinates.
create table duribun.growth_log (
  space uuid not null references public.couples(id) on delete cascade,
  seq bigint generated always as identity,
  kind text not null check (kind in ('register','visit','review','streak','return','snack','legacy')),
  week date not null,
  subject text not null,
  target_id uuid,
  xp integer not null check (xp >= 0),
  met boolean not null default false,
  primary key (space,kind,subject),
  unique (space,kind,target_id)
);
create index growth_week on duribun.growth_log(space,week,kind);
create index growth_recent on duribun.growth_log(space,seq desc) where xp > 0;
create unique index growth_single on duribun.growth_log(space,week,kind)
  where xp > 0 and kind in ('register','review','snack');
alter table duribun.growth_book enable row level security;
alter table duribun.growth_log enable row level security;
revoke all on duribun.growth_book,duribun.growth_log from public,anon,authenticated,service_role;

create function duribun.credit(space_id uuid, reason text, monday date, identity_key text,
  points integer, entry uuid default null, actual boolean default false)
returns boolean language plpgsql set search_path='' as $$
begin
  insert into duribun.growth_log(space,kind,week,subject,target_id,xp,met)
    values(space_id,reason,monday,identity_key,entry,points,actual) on conflict do nothing;
  if not found then return false; end if;
  if points>0 then
    insert into duribun.growth_book as b(space,xp,cherry,revision)
      values(space_id,points,reason='visit',1)
      on conflict(space) do update set xp=b.xp+points,
        cherry=b.cherry or excluded.cherry,revision=b.revision+1;
  end if;
  return true;
end $$;

create function duribun.award_activity(space_id uuid,target uuid,op text,moment timestamptz)
returns void language plpgsql set search_path='' as $$
declare
  p duribun.entries;
  today date := (moment at time zone 'Asia/Seoul')::date;
  this_week date := date_trunc('week',today::timestamp)::date;
  monday date;
  venue text;
  visit_key text;
  num integer;
  actual boolean;
  previous date;
begin
  select * into p from duribun.entries where id=target and couple_id=space_id;
  if not found then return; end if;
  -- The stored provider identifier or normalized user input survives a new
  -- manual place UUID. Include the couple so keys are never comparable across couples.
  venue := encode(sha256(convert_to(space_id::text || ':' ||
    case when p.provider_place_id is not null then 'id:' || p.provider_place_id
    else lower(regexp_replace(jsonb_build_array(p.name,p.address)::text,'[[:space:]]+','','g')) end,
    'UTF8')),'hex');
  if op in ('register','seed') then
    perform duribun.credit(space_id,'register',this_week,venue,
      case when exists(select from duribun.growth_log
        where space=space_id and week=this_week and kind='register') then 0 else 2 end,target);
  end if;
  if p.kind<>'visited' or op='seed' then return; end if;
  visit_key := venue || ':' || coalesce(to_char(p.visit_date,'YYYY-MM-DD'),'unknown');
  if op='review' then
    if (select count(*) from public.reviews r join public.couple_members m
        on m.couple_id=space_id and m.user_id=r.author_id where r.couple_place_id=target)=2 then
      -- Preserve the first recorded date across edits and review deletion.
      select coalesce((select split_part(subject,'#',1) from duribun.growth_log
        where space=space_id and kind='visit' and target_id=target),visit_key) into visit_key;
      perform duribun.credit(space_id,'review',this_week,visit_key,
        case when exists(select from duribun.growth_log
          where space=space_id and week=this_week and kind='review') then 0 else 4 end,target);
    end if;
    return;
  end if;
  if op not in ('register','visit') then return; end if;
  monday := date_trunc('week',coalesce(p.visit_date,today)::timestamp)::date;
  -- Backdated and undated memories can earn base XP but cannot manufacture
  -- a current streak or absence bonus. Date edits never re-award a visit.
  actual := p.visit_date is not null and monday=this_week;
  -- The same venue/date may have a different journal UUID after removal.
  -- Bind it to the first visit, so changing its date later cannot mint XP
  -- or qualify that duplicate's joint review a second time.
  if exists(select from duribun.growth_log where space=space_id and kind='visit' and subject=visit_key) then
    perform duribun.credit(space_id,'visit',monday,visit_key||'#'||target::text,0,target);
    return;
  end if;
  select count(*) into num from duribun.growth_log
    where space=space_id and week=monday and kind='visit' and xp>0;
  if not duribun.credit(space_id,'visit',monday,visit_key,
      case when num=0 then 20 when num<3 then 2 else 0 end,target,actual) then return; end if;
  if not actual or exists(select from duribun.growth_log
      where space=space_id and week=monday and met and target_id<>target) then return; end if;
  select max(week) into previous from duribun.growth_log
    where space=space_id and week<monday and met;
  if previous=monday-7 then
    perform duribun.credit(space_id,'streak',monday,monday::text,
      case when exists(select from duribun.growth_log
        where space=space_id and met and week=monday-14) then 2 else 1 end);
  elsif previous is not null then
    perform duribun.credit(space_id,'return',monday,monday::text,
      least(36,12*((monday-previous)/7-1)));
  end if;
end $$;

-- Deterministic random time per couple and week. Reloading cannot reroll it.
create function duribun.snack_at(space_id uuid,monday date)
returns timestamptz language sql immutable set search_path='' as $$
  select (monday::timestamp at time zone 'Asia/Seoul') +
    (('x'||substr(md5(space_id::text||to_char(monday,'YYYYMMDD')),1,7))::bit(28)::integer
      % 432000) * interval '1 second'
$$;

create function duribun.growth_state(space_id uuid,moment timestamptz)
returns jsonb language sql stable set search_path='' as $$
  with period as (
    select date_trunc('week',moment at time zone 'Asia/Seoul')::date as monday
  ), totals as (
    select count(*) filter(where kind='visit') visits,
      count(*) filter(where kind='register')>0 registered,
      count(*) filter(where kind='review')>0 reviewed,
      count(*) filter(where kind='snack')>0 snacked
    from duribun.growth_log,period where space=space_id and week=monday and xp>0
  )
  select jsonb_build_object(
    'xp',coalesce(b.xp,0),'cherry',coalesce(b.cherry,false),
    'item',coalesce(b.item,'none'),'pose',coalesce(b.pose,'none'),
    'revision',coalesce(b.revision,0),
    'snack',coalesce(b.cherry,false) and not totals.snacked and moment>=duribun.snack_at(space_id,monday),
    'weekly',to_jsonb(totals),
    'recent',array(select jsonb_build_object('kind',kind,'xp',xp,'week',week)
      from duribun.growth_log where space=space_id and xp>0 order by seq desc limit 8)
  ) from period cross join totals left join duribun.growth_book b on b.space=space_id
$$;

create function duribun.change_growth(space_id uuid,op text,a jsonb,moment timestamptz)
returns jsonb language plpgsql set search_path='' as $$
declare
  current_state jsonb := duribun.growth_state(space_id,moment);
  total integer := (current_state->>'xp')::integer;
  monday date := date_trunc('week',moment at time zone 'Asia/Seoul')::date;
  invalid jsonb := duribun.fail('invalid');
  stale jsonb := duribun.fail('conflict');
begin
  if jsonb_typeof(a->'revision') is distinct from 'number'
     or a->>'revision' !~ '^[0-9]+$' then return invalid; end if;
  if a->'revision'<>current_state->'revision' then return stale; end if;
  if op='snack' then
    if current_state->>'snack'<>'true' then return stale; end if;
    if not duribun.credit(space_id,'snack',monday,monday::text,2) then return stale; end if;
  elsif op='equip' then
    if not (case a->>'item'
      when 'none' then true when 'cherry' then current_state->>'cherry'='true'
      when 'clover' then total>=180 when 'sticker' then total>=240 when 'tiara' then total>=360
      else false end) or not (case a->>'pose'
      when 'none' then true when 'wave' then total>=120 when 'special' then total>=300
      else false end) then return invalid; end if;
    insert into duribun.growth_book as b(space,item,pose,revision)
      values(space_id,a->>'item',a->>'pose',1)
      on conflict(space) do update set item=excluded.item,pose=excluded.pose,revision=b.revision+1;
  else return invalid;
  end if;
  return '{"ok":true}'::jsonb;
end $$;

revoke all on function duribun.credit(uuid,text,date,text,integer,uuid,boolean),
  duribun.award_activity(uuid,uuid,text,timestamptz),
  duribun.snack_at(uuid,date),duribun.growth_state(uuid,timestamptz),
  duribun.change_growth(uuid,text,jsonb,timestamptz)
  from public,anon,authenticated,service_role;

-- Replay the retained records once, without receipts, notifications or
-- automatic outfit selection. Existing 3/10/20-visit appearances are floors.
do $$
declare
  event record;
  goal record;
  monday date := date_trunc('week',clock_timestamp() at time zone 'Asia/Seoul')::date;
begin
  lock table public.couple_places in share row exclusive mode;
  for event in
    select couple_id,id,'seed' as op,created_at as at_time from duribun.entries
    union all
    select couple_id,id,'visit',coalesce(visit_date::timestamp at time zone 'Asia/Seoul',created_at)
      from duribun.entries where kind='visited'
    union all
    select e.couple_id,e.id,'review',max(r.created_at) from duribun.entries e
      join public.reviews r on r.couple_place_id=e.id
      where e.kind='visited' group by e.couple_id,e.id having count(*)=2
    order by at_time,id,op
  loop
    perform duribun.award_activity(event.couple_id,event.id,event.op,event.at_time);
  end loop;
  for goal in
    select e.couple_id,
      (case when count(*)>=20 then 360 when count(*)>=10 then 180 else 60 end)-max(b.xp) as extra
    from duribun.entries e join duribun.growth_book b on b.space=e.couple_id
      where e.kind='visited' group by e.couple_id having count(*)>=3
  loop
    if goal.extra>0 then
      perform duribun.credit(goal.couple_id,'legacy',monday,'migration',goal.extra);
    end if;
  end loop;
end $$;

-- Keep the existing actor/couple locking, receipts, permission and disconnect
-- checks. Both place and XP writes roll back together on any error.
create or replace function public.v2(p_action text,p_input jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  u uuid := auth.uid();
  a jsonb := p_input;
  token uuid;
  c public.couples;
  owner_profile public.profiles;
  partner_profile jsonb;
  state_value text;
  moment timestamptz;
  code text := upper(btrim(a->>'code'));
  success jsonb := '{"ok":true}';
  invalid jsonb := duribun.fail('invalid');
  output jsonb;
  old duribun.receipts;
begin
  if u is null then return duribun.fail('forbidden'); end if;
  if jsonb_typeof(a) is distinct from 'object' or octet_length(a::text)>20000 then return invalid; end if;
  -- All changes take the same locks in user -> couple order. Serializes
  -- competing joins, cancellation, final upload links and disconnects.
  select * into owner_profile from public.profiles where id=u for update;
  if not found then return duribun.fail('forbidden'); end if;
  select s.* into c from public.couples s join public.couple_members m on m.couple_id=s.id
    where m.user_id=u for update of s;
  moment := clock_timestamp();
  if c.id is null then state_value := 'none';
  elsif c.status='disconnect_pending' then
    state_value := case when c.delete_after>moment then 'locked' else 'deleting' end;
  else
    select jsonb_build_object('displayName',p.display_name,'avatarUrl',p.avatar_url)
      into partner_profile from public.profiles p join public.couple_members m on m.user_id=p.id
      where m.couple_id=c.id and p.id<>u;
    state_value := case when found then 'active' else 'waiting' end;
  end if;
  if p_action='state' then
    output := success || jsonb_build_object('status',state_value,'now',moment,'coupleId',c.id);
    if state_value in ('locked','deleting') then
      return output || jsonb_build_object('requestedAt',c.disconnect_requested_at,'deleteAfter',c.delete_after);
    end if;
    if state_value='active' then
      output := output || jsonb_build_object('pair',duribun.pair_state(c.id),
        'growth',duribun.growth_state(c.id,moment));
    end if;
    return output || jsonb_build_object('name',c.name,'code',case when state_value='waiting' then c.invite_code end,
      'canCancelInvite',state_value='waiting' and coalesce(c.invite_owner=u,false),
      'self',jsonb_build_object('id',u,'email',owner_profile.email,'displayName',owner_profile.display_name,
        'avatarUrl',owner_profile.avatar_url),'partner',partner_profile);
  end if;
  if state_value in ('locked','deleting') and p_action not in ('disconnect','restore','receipt') then
    return duribun.fail('locked');
  end if;
  if p_action in ('list','match','detail','photo') then
    if state_value<>'active' then return duribun.fail('forbidden'); end if;
    case p_action
    when 'list' then return duribun.browse(c.id,a);
    when 'detail' then
      if exists(select from public.couple_places where couple_id=c.id and removed_at is null and id=(a->>'id')::uuid) then
        return duribun.details((a->>'id')::uuid);
      end if;
      return duribun.fail('not_found');
    when 'photo' then
      if exists(select from duribun.visible_photos f join public.couple_places cp on cp.id=f.place
        where cp.couple_id=c.id and f.path=a->>'path') then return success; end if;
      return duribun.fail('not_found');
    when 'match' then
      return success || jsonb_build_object('matches',array(
        select jsonb_build_object('id',p.id,'kind',p.kind,'providerId',p.provider_place_id,
          'name',p.name,'address',coalesce(p.address,''))
        from duribun.entries p
        where p.couple_id=c.id and ((a->'providerIds') ? p.provider_place_id or
          (length(btrim(a->>'name'))>0 and (position(lower(btrim(a->>'name')) in lower(p.name))>0
            or position(lower(p.name) in lower(a->>'name'))>0
            or lower(p.address)=lower(a->>'address')))) order by p.created_at desc limit 20));
    end case;
  end if;
  token := (a->>'requestId')::uuid;
  if token is null then return invalid; end if;
  select * into old from duribun.receipts r where r.actor=u and r.token=(a->>'requestId')::uuid;
  if p_action='receipt' then
    if state_value in ('locked','deleting') and old.action is distinct from 'disconnect' then
      return duribun.fail('locked');
    end if;
    return success || jsonb_strip_nulls(jsonb_build_object('result',old.result));
  end if;
  if p_action in ('pairSettings','proposePet','acceptPet','guide','equip','snack') and
      (state_value<>'active' or c.id is distinct from (a->>'coupleId')::uuid) then
    return duribun.fail('forbidden');
  end if;
  if old.actor is not null then
    if old.action<>p_action then return duribun.fail('conflict'); end if;
    return old.result;
  end if;
  output := success;
  case p_action
  when 'create' then
    if state_value='waiting' then return success; end if;
    if state_value<>'none' then return duribun.fail('already_member'); end if;
    if a?'name' and (jsonb_typeof(a->'name')<>'string' or
        not coalesce(length(btrim(a->>'name')) between 1 and 20,false)) then return invalid; end if;
    insert into public.couples(name,invite_code,friend_code,invite_owner)
      values(coalesce(btrim(a->>'name'),''),public.generate_public_code(),public.generate_public_code(),u)
      returning * into c;
    insert into public.couple_members values(c.id,u,default);
    if not (a?'name') then
      insert into duribun.pair_settings(space,onboarding,ready) values(c.id,true,false);
    end if;
  when 'join' then
    if code is null or code !~ '^[A-Z0-9]{6}$' then return invalid; end if;
    if code=c.invite_code then return duribun.fail('self_code'); end if;
    if state_value<>'none' then return duribun.fail('already_member'); end if;
    select * into c from public.couples where invite_code=code for update;
    if not found then return duribun.fail('not_found'); end if;
    if c.status<>'active' then return duribun.fail('locked'); end if;
    if (select count(*) from public.couple_members where couple_id=c.id)<>1 then return duribun.fail('full'); end if;
    insert into public.couple_members values(c.id,u,default);
    update public.couples set invite_owner=null where id=c.id;
  when 'cancelInvite' then
    if state_value='active' then return duribun.fail('connected'); end if;
    if c.invite_owner is distinct from u or c.id is distinct from (a->>'coupleId')::uuid
      or state_value<>'waiting' then return duribun.fail('forbidden'); end if;
    delete from public.couples where id=c.id;
    return success;
  when 'disconnect','restore' then
    if c.id is null or c.id is distinct from (a->>'coupleId')::uuid then return duribun.fail('forbidden'); end if;
    if p_action='disconnect' then
      if state_value='waiting' then return duribun.fail('forbidden'); end if;
      if state_value<>'active' then return success; end if;
      moment := clock_timestamp();
      update public.couples set status='disconnect_pending',disconnect_requested_at=moment,
        disconnect_requested_by=u,delete_after=moment+interval '168 hours' where id=c.id;
    else
      update public.couples set status='active',disconnect_requested_at=null,disconnect_requested_by=null,
        delete_after=null where id=c.id and status='disconnect_pending' and delete_after>clock_timestamp();
      if not found then return duribun.fail('expired'); end if;
    end if;
  when 'pairSettings','proposePet','acceptPet','guide' then
    output := duribun.change_pair(p_action,a,c.id);
  when 'equip','snack' then
    output := duribun.change_growth(c.id,p_action,a,moment);
  when 'profile' then
    if not coalesce(length(btrim(a->>'displayName')) between 1 and 20,false)
      or (a->>'avatarUrl' not like 'https://%') then return invalid; end if;
    update public.profiles set display_name=btrim(a->>'displayName'),
      avatar_url=case when a?'avatarUrl' then a->>'avatarUrl' else avatar_url end where id=u;
  else
    if state_value<>'active' then return duribun.fail('forbidden'); end if;
    output := duribun.change_place(p_action,a,c.id,token);
  end case;
  if output->>'ok'='true' and p_action<>'stagePhoto' then
    if p_action in ('register','visit','review') then
      perform duribun.award_activity(c.id,(output->>'id')::uuid,p_action,moment);
    end if;
    insert into duribun.receipts values(u,token,c.id,p_action,output);
  end if;
  return output;
exception
  when unique_violation then return duribun.fail('duplicate_code');
  when data_exception or check_violation or not_null_violation then return duribun.fail('invalid');
end $$;
revoke all on function public.v2(text,jsonb) from public,anon;
grant execute on function public.v2(text,jsonb) to authenticated;

create or replace function duribun.broadcast_journal()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  space_id uuid;
  journal_target uuid;
  kind text := 'state';
begin
  if tg_table_name = 'receipts' then
    space_id := new.space;
    case new.action
      when 'create','join','disconnect','restore','pairSettings','proposePet','acceptPet','equip','snack' then null;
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
