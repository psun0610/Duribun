-- Absent settings mean an existing / named invitation: no forced onboarding.
-- The active couple lock in public.v2 guards all reads and changes below.
create table duribun.pair_settings (
  space uuid primary key references public.couples(id) on delete cascade,
  onboarding boolean not null default false,
  ready boolean not null default true,
  started_on date,
  revision integer not null default 0 check (revision >= 0),
  species text check (species in ('dog','cat','hamster','bear','mochi')),
  pet_name text check (length(pet_name) between 1 and 10),
  proposed_by uuid,
  accepted boolean not null default false,
  check ((species is null and pet_name is null and proposed_by is null and not accepted)
      or (species is not null and pet_name is not null and proposed_by is not null))
);
create table duribun.guide_progress (
  space uuid not null,
  actor uuid not null,
  choice text not null check (choice in ('done','skipped')),
  primary key (space,actor),
  foreign key (space,actor) references public.couple_members(couple_id,user_id) on delete cascade
);
alter table duribun.pair_settings enable row level security;
alter table duribun.guide_progress enable row level security;
revoke all on duribun.pair_settings,duribun.guide_progress from public,anon,authenticated,service_role;

create function duribun.pair_state(space_id uuid)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object(
    'ready',coalesce(p.ready,true),
    'startedOn',p.started_on,
    'guide',coalesce(g.choice,case when p.onboarding then 'new' else 'skipped' end),
    'revision',coalesce(p.revision,0),
    'pet',case when p.species is not null then jsonb_build_object(
      'species',p.species,'name',p.pet_name,'mine',p.proposed_by=auth.uid(),'accepted',p.accepted) end
  ) from (values(space_id)) s(id)
    left join duribun.pair_settings p on p.space=s.id
    left join duribun.guide_progress g on g.space=s.id and g.actor=auth.uid()
$$;
revoke all on function duribun.pair_state(uuid) from public,anon,authenticated,service_role;

create function duribun.change_pair(op text,a jsonb,space_id uuid)
returns jsonb language plpgsql set search_path='' as $$
declare
  u uuid := auth.uid();
  p duribun.pair_settings;
  label text := regexp_replace(a->>'name','^[[:space:]]+|[[:space:]]+$','','g');
  success jsonb := '{"ok":true}';
  invalid jsonb := duribun.fail('invalid');
  stale jsonb := duribun.fail('conflict');
begin
  -- No shared revision or partner signal for a personal guide preference.
  if op='guide' then
    if not coalesce(a->>'guide' in ('done','skipped'),false) then return invalid; end if;
    insert into duribun.guide_progress(space,actor,choice) values(space_id,u,a->>'guide')
      on conflict (space,actor) do update set choice=excluded.choice;
    return success;
  end if;
  if jsonb_typeof(a->'revision') is distinct from 'number'
      or a->>'revision' !~ '^[0-9]+$' then return invalid; end if;
  select * into p from duribun.pair_settings where space=space_id;
  if coalesce(p.revision,0)<>(a->>'revision')::integer then return stale; end if;
  if a?'name' and (jsonb_typeof(a->'name')<>'string' or label ~ '[[:cntrl:]]') then return invalid; end if;

  case op
  when 'pairSettings' then
    if length(label)>20 then return invalid; end if;
    if a?'startedOn' then
      if a->>'startedOn' is not null and a->>'startedOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        return invalid;
      end if;
      p.started_on := (a->>'startedOn')::date;
      if p.started_on>(clock_timestamp() at time zone 'Asia/Seoul')::date then return invalid; end if;
    end if;
    -- Empty name means "later", never erase an existing name on skip.
    if length(label)>0 then update public.couples set name=label where id=space_id; end if;
    p.ready := true;
  when 'proposePet' then
    if p.accepted then return stale; end if;
    if not coalesce(length(label) between 1 and 10 and
        a->>'species' in ('dog','cat','hamster','bear','mochi'),false) then return invalid; end if;
    p.species := a->>'species';
    p.pet_name := label;
    p.proposed_by := u;
  when 'acceptPet' then
    if p.accepted or p.proposed_by is null or p.proposed_by=u then return stale; end if;
    p.accepted := true;
  else return invalid;
  end case;
  insert into duribun.pair_settings(space,ready,started_on,revision,species,pet_name,proposed_by,accepted)
    values(space_id,coalesce(p.ready,true),p.started_on,coalesce(p.revision,0)+1,p.species,
      p.pet_name,p.proposed_by,coalesce(p.accepted,false))
    on conflict (space) do update set ready=excluded.ready,started_on=excluded.started_on,
      revision=excluded.revision,species=excluded.species,pet_name=excluded.pet_name,
      proposed_by=excluded.proposed_by,accepted=excluded.accepted;
  return success;
end $$;
revoke all on function duribun.change_pair(text,jsonb,uuid) from public,anon,authenticated,service_role;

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
      output := output || jsonb_build_object('pair',duribun.pair_state(c.id));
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
  if p_action in ('pairSettings','proposePet','acceptPet','guide') and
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
      when 'create','join','disconnect','restore','pairSettings','proposePet','acceptPet' then null;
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
