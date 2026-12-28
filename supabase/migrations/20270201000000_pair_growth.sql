-- DURI-PAIR. The existing public.v2 actor/couple lock, receipt, private
-- broadcast and shared visit ledger stay in place. Never replay rewards.
-- A web rollback can leave this migration installed. Earlier clients still
-- read the caller's outfit, XP and care; a five-hit catch is no longer paid.
do $pair$
declare
  rpc text := pg_get_functiondef('public.v2(text,jsonb)'::regprocedure);
  reader text := pg_get_functiondef('duribun.growth_state(uuid,timestamptz)'::regprocedure);
  writer text := pg_get_functiondef('duribun.change_growth(uuid,text,jsonb,timestamptz)'::regprocedure);
begin
  if position('for update of s' in rpc)=0
    or position('duribun.change_growth(c.id,p_action,a,moment)' in rpc)=0
    or position('duribun.growth_state(c.id,moment)' in rpc)=0
    or position('b.care_halves' in reader)=0
    or position('duribun.growth_state(space_id,moment)' in writer)=0
    or position('peachCamera' in writer)=0
    or to_regclass('duribun.pet_owners') is not null then
    raise exception 'Unexpected paired growth contract';
  end if;
  set local lock_timeout='4s';
  -- Drain writers from the previous version before changing the daily cap.
  lock table public.couples in exclusive mode;

  -- NULL fields inherit the existing shared character and outfit. That book
  -- remains the non-decreasing common baseline, including pre-cutover halves.
  create table duribun.pet_owners (
    space uuid not null,
    actor uuid not null,
    species text check (species in ('dog','cat','hamster','bear','mochi')),
    pet_name text check (length(pet_name) between 1 and 10 and pet_name !~ '[[:cntrl:]]'),
    halves integer not null default 0 check (halves>=0),
    outfit_version integer check (outfit_version>0),
    item text check (item in ('none','cherry','clover','sticker','tiara',
      'pudding','crown','whiskers','rice','backpack','camera','trailPack',
      'filmCamera','starPack','peachCamera','sunglasses')),
    pose text check (pose in ('none','wave','special')),
    reaction text check (reaction in ('heart','wiggle','spin')),
    primary key(space,actor),
    foreign key(space,actor) references public.couple_members(couple_id,user_id) on delete cascade,
    check ((pet_name is null)=(species is null)),
    check (num_nonnulls(outfit_version,item,pose,reaction) in (0,4))
  );
  -- Only personal half-point grants go here. Do not rewrite previous shared
  -- feed/play events or infer an action for the partner who did not perform it.
  create table duribun.pet_awards (
    space uuid not null,
    actor uuid not null,
    day date not null,
    kind text not null check (kind in ('cookie','catch')),
    happened_at timestamptz not null,
    round_id uuid,
    primary key (space,day,actor,kind),
    foreign key(space,actor) references public.couple_members(couple_id,user_id) on delete cascade,
    check (day=(happened_at at time zone 'Asia/Seoul')::date),
    check ((kind='catch')=(round_id is not null)),
    unique (space,actor,round_id)
  );
  alter table duribun.pet_owners enable row level security;
  alter table duribun.pet_awards enable row level security;
  revoke all on duribun.pet_owners,duribun.pet_awards from public,anon,authenticated,service_role;

  -- Leave the function OIDs called by public.v2 intact. Keep the previous
  -- reader for the shared ledger and the writer for shared actions only.
  execute replace(reader,'FUNCTION duribun.growth_state(','FUNCTION duribun.shared_growth_state(');
  execute replace(writer,'FUNCTION duribun.change_growth(','FUNCTION duribun.change_shared_growth(');
  revoke all on function duribun.shared_growth_state(uuid,timestamptz),
    duribun.change_shared_growth(uuid,text,jsonb,timestamptz)
    from public,anon,authenticated,service_role;

create or replace function duribun.growth_state(space_id uuid,moment timestamptz)
returns jsonb language sql stable set search_path='' as $sql$
  with core as materialized (
    select auth.uid() uid, (moment at time zone 'Asia/Seoul')::date today,
      duribun.shared_growth_state(space_id,moment) base
  ), pets as materialized (
    select m.user_id=uid mine, m.user_id owner_id,
      coalesce(o.outfit_version,(base->>'outfitVersion')::integer) version,
      jsonb_build_object(
        'xp',(base->>'xp')::numeric + coalesce(o.halves,0)*0.5,
        'item',coalesce(o.item,base->>'roomItem',base->>'item'),
        'pose',coalesce(o.pose,base->>'pose'),
        'reaction',coalesce(o.reaction,base->>'reaction'),
        'pet',jsonb_build_object(
          'species',coalesce(o.species,s.species,'hamster'),
          'name',coalesce(o.pet_name,s.pet_name,nullif(left(btrim(p.display_name),10),''),'두리'),
          'configured',o.species is not null or s.species is not null
        )
      ) value
    from core cross join public.couple_members m
      join public.couple_members peer on peer.couple_id=m.couple_id and peer.user_id<>m.user_id
      join public.profiles p on p.id=peer.user_id
      left join duribun.pair_settings s on s.space=m.couple_id and s.accepted
      left join duribun.pet_owners o on o.space=m.couple_id and o.actor=m.user_id
    where m.couple_id=space_id
  ), activity as (
    select kind,happened_at,actor=uid mine,actor,true legacy
      from duribun.care_events,core where space=space_id and day=today
    union all
    select kind,happened_at,actor=uid,actor,false
      from duribun.pet_awards,core where space=space_id and day=today
  ), daily as (
    select (array_agg(case when mine then 0 else 1 end order by happened_at,actor)
              filter(where kind='cookie'))[1] first_cookie,
      count(*) filter(where kind='milk')>0 milk,
      count(*) filter(where kind='cookie' and legacy)>0 shared_cookie,
      count(*) filter(where kind='catch' and legacy)>0 shared_catch,
      count(*) filter(where kind='cookie' and mine)>0 own_cookie,
      coalesce(jsonb_agg(jsonb_build_object('actor',case when mine then 0 else 1 end,
        'kind',kind) order by happened_at,kind),'[]'::jsonb) events
    from activity
  ), room as (
    select daily.*,case when not shared_cookie and not own_cookie then 'cookie'
                         when first_cookie=1 and not milk then 'milk' end food
    from daily
  )
  select (base-'roomItem') || me.value || jsonb_build_object(
    'partner',partner.value,'seat',case when me.owner_id<partner.owner_id then 0 else 1 end,
    'sharedXp',greatest((me.value->>'xp')::numeric,(partner.value->>'xp')::numeric),
    'outfitVersion',me.version,'snack',food is not null,
    'care',jsonb_build_object('date',today-date '1970-01-01','actor',0,'kind',food,
      'day',jsonb_build_object('cookie',first_cookie,'milk',milk,'special',array[false,false],
        'shared',jsonb_build_object('cookie',shared_cookie,'catch',shared_catch),'events',events)),
    'weekly',(base->'weekly') || jsonb_build_object('snacked',(base#>>'{weekly,snacked}')::boolean
      or exists(select from duribun.pet_awards
        where space=space_id and actor=uid and kind='cookie'
          and day between date_trunc('week',today::timestamp)::date and today))
  ) || case when me.value->>'item' in ('none','cherry','clover','sticker','tiara')
        then '{}'::jsonb else jsonb_build_object('item','none','roomItem',me.value->>'item') end
  from core cross join room cross join pets me cross join pets partner
  where me.mine and not partner.mine
$sql$;

create or replace function duribun.change_growth(space_id uuid,op text,a jsonb,moment timestamptz)
returns jsonb language plpgsql set search_path='' as $sql$
declare
  actor_id uuid := auth.uid();
  today date := (moment at time zone 'Asia/Seoul')::date;
  snapshot jsonb := duribun.growth_state(space_id,moment);
  total numeric := (snapshot->>'sharedXp')::numeric;
  choice text := a->>'item';
  task text := a->>'kind';
  pet text := a#>>'{pet,species}';
  label text := regexp_replace(a#>>'{pet,name}','^[[:space:]]+|[[:space:]]+$','','g');
  round_key uuid;
  version integer;
  invalid jsonb := duribun.fail('invalid');
  stale jsonb := duribun.fail('conflict');
begin
  if snapshot is null or actor_id is null then return duribun.fail('forbidden'); end if;
  if jsonb_typeof(a->'revision') is distinct from 'number' or a->>'revision' !~ '^[0-9]+$'
    or a ?| array['actor','userId','owner','seat','partner','xp'] then return invalid; end if;
  if (a->'revision')>(snapshot->'revision') then return stale; end if;

  if op='equip' then
    if a?'outfitVersion' then
      if a->'outfitVersion'<>snapshot->'outfitVersion' then return stale; end if;
    elsif a->'revision'<>snapshot->'revision' or snapshot?'roomItem' or a?'pet' then
      return stale;
    end if;
    if a?'pet' and (jsonb_typeof(a#>'{pet,name}') is distinct from 'string'
      or not coalesce(length(label) between 1 and 10 and label !~ '[[:cntrl:]]'
        and pet in ('dog','cat','hamster','bear','mochi'),false)) then return invalid; end if;
    if a?'reaction' and (jsonb_typeof(a->'reaction')<>'string'
      or a->>'reaction' not in ('heart','wiggle','spin')) then return invalid; end if;
    if not (case
      when choice in ('none','backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses')
        then true
      when choice='cherry' then snapshot->>'cherry'='true'
      when choice='clover' then total>=180 when choice='sticker' then total>=240 when choice='tiara' then total>=360
      when choice in ('pudding','crown') then (snapshot->'gifts')?choice
      when choice='rice' then (snapshot->>'visitsForRice')::int>=2
      when choice='whiskers' then (snapshot->>'milkDays')::int>=3
      else false end) or not (case a->>'pose'
        when 'none' then true when 'wave' then total>=120 when 'special' then total>=300
        else false end) then return invalid; end if;

    insert into duribun.pet_owners as p(space,actor,species,pet_name,item,pose,reaction,outfit_version)
      values(space_id,actor_id,pet,label,choice,a->>'pose',coalesce(a->>'reaction',snapshot->>'reaction'),
        (snapshot->>'outfitVersion')::integer+1)
      on conflict (space,actor) do update
        set species=coalesce(excluded.species,p.species),pet_name=coalesce(excluded.pet_name,p.pet_name),
          item=excluded.item,pose=excluded.pose,reaction=excluded.reaction,outfit_version=excluded.outfit_version;
  elsif op='snack' then
    if not (a?'kind') and not (a?'date') then
      if a->'revision'<>snapshot->'revision' then return stale; end if;
      task:=snapshot#>>'{care,kind}';
      if task is null then return stale; end if;
    elsif task is null or jsonb_typeof(a->'date') is distinct from 'number' then return invalid;
    elsif a->'date' is distinct from snapshot#>'{care,date}' then return stale; end if;
    if task in ('milk','sleep','wake','pet','play','gift') then
      return duribun.change_shared_growth(space_id,op,a,moment);
    elsif task='cookie' then
      if task is distinct from snapshot#>>'{care,kind}' then return stale; end if;
    elsif task='catch' then
      round_key:=(a->>'roundId')::uuid;
      if round_key is null or jsonb_typeof(a->'combo') is distinct from 'number'
          or a->>'combo' !~ '^[0-9]{1,5}$' or (a->>'combo')::int not between 10 and 10000
        then return invalid; end if;
      -- Each participant starts their own server-timed round. A spectator
      -- does not have a play event. Hits are simulated by the game client.
      if (snapshot->>'asleep')::boolean or (snapshot#>>'{care,day,shared,catch}')::boolean
        or not exists (
          select from duribun.care_events where space=space_id and day=today and actor=actor_id
            and kind='play' and round_id=round_key
            and happened_at between moment-interval '10 minutes' and moment-interval '2 seconds'
        ) then return stale; end if;
    else return invalid;
    end if;

    insert into duribun.pet_awards(space,actor,day,kind,happened_at,round_id)
      values(space_id,actor_id,today,task,moment,round_key) on conflict do nothing;
    if not found then return stale; end if;
    insert into duribun.pet_owners as p(space,actor,halves) values(space_id,actor_id,1)
      on conflict(space,actor) do update set halves=p.halves+1;
  else return invalid; end if;

  -- The shared revision drives Realtime delivery and reconnect snapshots. An
  -- independent per-owner wardrobe version keeps the other draft valid.
  insert into duribun.growth_book as b(space,revision)
    values(space_id,1) on conflict(space) do update
    set revision=b.revision+1,asleep=case when task='cookie' and op='snack' then false else b.asleep end
    returning revision into version;
  return jsonb_build_object('ok',true,'revision',version);
end $sql$;
revoke all on function duribun.growth_state(uuid,timestamptz),duribun.change_growth(uuid,text,jsonb,timestamptz)
  from public,anon,authenticated,service_role;
end $pair$;
