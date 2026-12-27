-- ADS-02. public.v2 already locks the actor and active couple, sets moment
-- after locking, and commits each successful request with a private receipt.
-- Keep the original integral growth ledger and all pre-cutover snack credits.
-- Roll back the app without discarding earned half-points or new ornaments.
do $guard$
declare
  rpc text := pg_get_functiondef('public.v2(text,jsonb)'::regprocedure);
begin
  if position('for update of s' in rpc)=0 or position('duribun.change_growth(c.id,p_action,a,moment)' in rpc)=0
    or position('duribun.growth_state(c.id,moment)' in rpc)=0
    or position('duribun.credit(space_id,''snack''' in pg_get_functiondef(
      'duribun.change_growth(uuid,text,jsonb,timestamptz)'::regprocedure))=0
    or to_regclass('duribun.care_events') is not null then
    raise exception 'Unexpected growth contract';
  end if;
-- Keep the lock, existing venue seed and new receipt trigger in one SQL
-- statement even when the migration client executes statements separately.
set local lock_timeout='4s';
lock table public.couple_places in share row exclusive mode;
alter table duribun.growth_book
  add column care_halves integer not null default 0 check (care_halves>=0),
  add column milk_days integer not null default 0 check (milk_days>=0),
  add column asleep boolean not null default false,
  add column outfit_version integer not null default 0 check (outfit_version>=0),
  add column gifts text[] not null default '{}' check (gifts <@ array['pudding','crown']),
  add column room_item text check (room_item is null or (room_item in ('pudding','crown','rice','whiskers') and item='none')),
  add column rice_venues text[] not null default '{}' check (cardinality(rice_venues)<=2);

-- One daily activity per actor. The latest play supersedes a previous round.
-- The additional unique index binds each shared reward to the couple's day.
create table duribun.care_events (
  space uuid not null references public.couples(id) on delete cascade,
  day date not null,
  actor uuid not null,
  kind text not null check (kind in ('cookie','milk','pet','sleep','wake','play','catch')),
  happened_at timestamptz not null,
  round_id uuid,
  primary key (space,day,actor,kind),
  check (day=(happened_at at time zone 'Asia/Seoul')::date),
  check ((kind in ('play','catch'))=(round_id is not null))
);
create unique index care_daily_award on duribun.care_events(space,day,kind)
  where kind in ('cookie','milk','catch');
alter table duribun.care_events enable row level security;
revoke all on duribun.care_events from public,anon,authenticated,service_role;

-- Reuse the existing couple-scoped venue identity. Never persist the address,
-- provider response, or a review. A visit with an undecided rubric qualifies
-- once its first review confirms the category. Undo cannot revoke ownership.
insert into duribun.growth_book as b(space,rice_venues)
  select e.couple_id,(array_agg(distinct duribun.push_venue(e)))[1:2]
    from duribun.entries e where e.kind='visited' and e.category='restaurant'
    group by e.couple_id
  on conflict(space) do update set rice_venues=excluded.rice_venues;

create function duribun.rice_visit()
returns trigger language plpgsql set search_path='' as $$
declare
  venue text;
begin
  if exists(select from duribun.growth_book where space=new.space and cardinality(rice_venues)>=2)
    then return null; end if;
  select duribun.push_venue(e) into venue from duribun.entries e
    where e.couple_id=new.space and e.id=(new.result->>'id')::uuid
      and e.kind='visited' and e.category='restaurant';
  if venue is not null then
    insert into duribun.growth_book as b(space,rice_venues,revision) values(new.space,array[venue],1)
      on conflict(space) do update set rice_venues=array_append(b.rice_venues,venue),revision=b.revision+1
        where cardinality(b.rice_venues)<2 and not (venue=any(b.rice_venues));
  end if;
  return null;
end $$;
revoke all on function duribun.rice_visit() from public,anon,authenticated,service_role;
create trigger rice_visit after insert on duribun.receipts
  for each row when (new.action in ('register','visit','review'))
  execute function duribun.rice_visit();

-- Relative actor indexes are local to this response (0=self, 1=partner).
-- No raw account identifiers, round identifiers or advertising grants leave SQL.
create or replace function duribun.growth_state(space_id uuid,moment timestamptz)
returns jsonb language sql stable set search_path='' as $$
  with period as (
    select (moment at time zone 'Asia/Seoul')::date today,
      date_trunc('week',moment at time zone 'Asia/Seoul')::date monday
  ), totals as (
    select count(*) filter(where kind='visit') visits,
      count(*) filter(where kind='register')>0 registered,
      count(*) filter(where kind='review')>0 reviewed,
      count(*) filter(where kind='snack')>0 snacked
    from duribun.growth_log,period where space=space_id and week=monday and xp>0
  ), activity as (
    select kind,happened_at,case when actor=auth.uid() then 0 else 1 end who
      from duribun.care_events,period where space=space_id and day=today
  ), daily as (
    select max(who) filter(where kind='cookie') cookie, count(*) filter(where kind='milk')>0 milk,
      coalesce(jsonb_agg(jsonb_build_object('actor',who,'kind',kind) order by happened_at),'[]') events
      from activity
  ), room as (
    select daily.*,case when cookie is null then 'cookie' when cookie=1 and not milk then 'milk' end food
      from daily
  )
  select jsonb_build_object(
    'xp',coalesce(b.xp+b.care_halves*0.5,0),'cherry',coalesce(b.cherry,false),
    'item',coalesce(b.item,'none'),'pose',coalesce(b.pose,'none'),
    'reaction',coalesce(b.reaction,'heart'),'revision',coalesce(b.revision,0),
    'outfitVersion',coalesce(b.outfit_version,0),'gifts',coalesce(b.gifts,'{}'::text[]),
    'milkDays',coalesce(b.milk_days,0),'visitsForRice',coalesce(cardinality(b.rice_venues),0),
    'asleep',coalesce(b.asleep,false),'snack',food is not null,
    'care',jsonb_build_object('date',today-date '1970-01-01','actor',0,'kind',food,
      'day',jsonb_build_object('cookie',cookie,'milk',milk,'special',array[false,false],'events',events)),
    'weekly',to_jsonb(totals)||jsonb_build_object('snacked',snacked or exists(
      select from duribun.care_events where space=space_id and day between monday and today and kind='cookie')),
    'recent',array(select jsonb_build_object('kind',kind,'xp',xp,'week',week)
      from duribun.growth_log where space=space_id and xp>0 order by seq desc limit 8)
  ) || case when b.room_item is null then '{}'::jsonb else jsonb_build_object('roomItem',b.room_item) end
  from period cross join totals cross join room left join duribun.growth_book b on b.space=space_id
$$;

create or replace function duribun.change_growth(space_id uuid,op text,a jsonb,moment timestamptz)
returns jsonb language plpgsql set search_path='' as $$
declare
  actor_id uuid := auth.uid();
  today date := (moment at time zone 'Asia/Seoul')::date;
  snapshot jsonb := duribun.growth_state(space_id,moment);
  total numeric := (snapshot->>'xp')::numeric;
  choice text := a->>'item';
  task text := a->>'kind';
  round_key uuid;
  version integer;
  invalid jsonb := duribun.fail('invalid');
  stale jsonb := duribun.fail('conflict');
begin
  if jsonb_typeof(a->'revision') is distinct from 'number' or a->>'revision' !~ '^[0-9]+$'
    then return invalid; end if;
  if (a->'revision')>(snapshot->'revision') then return stale; end if;
  if op='equip' then
    -- A concurrent feed cannot invalidate a private outfit draft. Older
    -- clients still use the original strict revision and know no new items.
    if a?'outfitVersion' then
      if a->'outfitVersion'<>snapshot->'outfitVersion' then return stale; end if;
    elsif a->'revision'<>snapshot->'revision' or snapshot?'roomItem' then return stale; end if;
    if a?'reaction' and (jsonb_typeof(a->'reaction')<>'string' or a->>'reaction' not in ('heart','wiggle','spin'))
      then return invalid; end if;
    if not (case choice
      when 'none' then true when 'cherry' then snapshot->>'cherry'='true'
      when 'clover' then total>=180 when 'sticker' then total>=240 when 'tiara' then total>=360
      when 'pudding' then (snapshot->'gifts')?'pudding' when 'crown' then (snapshot->'gifts')?'crown'
      when 'rice' then (snapshot->>'visitsForRice')::int>=2
      when 'whiskers' then (snapshot->>'milkDays')::int>=3
      else false end) or not (case a->>'pose'
      when 'none' then true when 'wave' then total>=120 when 'special' then total>=300
      else false end) then return invalid; end if;
    insert into duribun.growth_book as b(space,item,room_item,pose,reaction,revision,outfit_version)
      values(space_id,case when choice in ('pudding','crown','whiskers','rice') then 'none' else choice end,
        case when choice in ('pudding','crown','whiskers','rice') then choice end,
        a->>'pose',coalesce(a->>'reaction','heart'),1,1)
      on conflict(space) do update set item=excluded.item,room_item=excluded.room_item,pose=excluded.pose,
        reaction=coalesce(a->>'reaction',b.reaction),revision=b.revision+1,outfit_version=b.outfit_version+1
      returning revision into version;
  elsif op='snack' then
    -- Older clients sent the generic snack command. Only accept their exact
    -- current view and resolve it to the remaining free food, never to an ad.
    if not (a?'kind') and not (a?'date') then
      if a->'revision'<>snapshot->'revision' then return stale; end if;
      task:=snapshot#>>'{care,kind}';
      if task is null then return stale; end if;
    elsif task is null or task not in ('cookie','milk','sleep','wake','pet','play','catch','gift')
      or jsonb_typeof(a->'date') is distinct from 'number' then return invalid;
    elsif a->'date' is distinct from snapshot#>'{care,date}' then return stale; end if;
    if task='gift' then
      if choice is null or choice not in ('pudding','crown') then return invalid; end if;
      if (snapshot->'gifts')?choice then return stale; end if;
    else
      if task in ('cookie','milk') and task is distinct from snapshot#>>'{care,kind}' then return stale; end if;
      if task in ('sleep','wake') and (a->'revision'<>snapshot->'revision'
         or (task='sleep')=(snapshot->>'asleep')::boolean) then return stale; end if;
      if task='pet' and (snapshot->>'asleep')::boolean then return stale; end if;
      if task in ('play','catch') then
        round_key:=(a->>'roundId')::uuid;
        if round_key is null then return invalid; end if;
      end if;
      if task='catch' then
        if jsonb_typeof(a->'combo') is distinct from 'number' or a->>'combo' !~ '^[0-9]{1,5}$'
           or (a->>'combo')::int not between 5 and 10000 then return invalid; end if;
        -- The client simulates the hits. Verify the active account's latest
        -- server-timed round, a plausible elapsed interval and the daily cap.
        if (snapshot->>'asleep')::boolean or not exists (
          select from duribun.care_events where space=space_id and day=today and actor=actor_id
            and kind='play' and round_id=round_key
            and happened_at between moment-interval '10 minutes' and moment-interval '2 seconds'
        ) then return stale; end if;
      end if;
      if task in ('cookie','milk','catch') then
        insert into duribun.care_events(space,day,actor,kind,happened_at,round_id)
          values(space_id,today,actor_id,task,moment,round_key) on conflict do nothing;
        if not found then return stale; end if;
      else
        insert into duribun.care_events(space,day,actor,kind,happened_at,round_id)
          values(space_id,today,actor_id,task,moment,round_key)
          on conflict(space,day,actor,kind) do update set happened_at=excluded.happened_at,round_id=excluded.round_id;
      end if;
    end if;
    insert into duribun.growth_book as b(space,revision,asleep,care_halves,milk_days,gifts)
      values(space_id,1,task='sleep',(task in ('cookie','catch'))::int,(task='milk')::int,
        case when task='gift' then array[choice] else '{}'::text[] end)
      on conflict(space) do update set revision=b.revision+1,
        asleep=case when task in ('sleep','wake','play','cookie','milk') then excluded.asleep else b.asleep end,
        care_halves=b.care_halves+excluded.care_halves,milk_days=b.milk_days+excluded.milk_days,
        gifts=b.gifts||excluded.gifts
      returning revision into version;
  else return invalid; end if;
  return jsonb_build_object('ok',true,'revision',version);
end $$;
revoke all on function duribun.growth_state(uuid,timestamptz),duribun.change_growth(uuid,text,jsonb,timestamptz)
  from public,anon,authenticated,service_role;
end $guard$;
