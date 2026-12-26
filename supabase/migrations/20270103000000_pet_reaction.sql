-- DURI-02. Keep the existing v2 couple lock, CAS, receipt and private broadcast.
-- App rollback is safe without removing this column. Legacy equip writes omit
-- reaction and preserve the couple's last choice.
alter table duribun.growth_book add column reaction text not null default 'heart'
  check (reaction in ('heart','wiggle','spin'));

create or replace function duribun.growth_state(space_id uuid,moment timestamptz)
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
    'reaction',coalesce(b.reaction,'heart'),'revision',coalesce(b.revision,0),
    'snack',coalesce(b.cherry,false) and not totals.snacked and moment>=duribun.snack_at(space_id,monday),
    'weekly',to_jsonb(totals),
    'recent',array(select jsonb_build_object('kind',kind,'xp',xp,'week',week)
      from duribun.growth_log where space=space_id and xp>0 order by seq desc limit 8)
  ) from period cross join totals left join duribun.growth_book b on b.space=space_id
$$;

create or replace function duribun.change_growth(space_id uuid,op text,a jsonb,moment timestamptz)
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
    if a ? 'reaction' and (jsonb_typeof(a->'reaction') <> 'string'
       or a->>'reaction' not in ('heart','wiggle','spin')) then return invalid; end if;
    if not (case a->>'item'
      when 'none' then true when 'cherry' then current_state->>'cherry'='true'
      when 'clover' then total>=180 when 'sticker' then total>=240 when 'tiara' then total>=360
      else false end) or not (case a->>'pose'
      when 'none' then true when 'wave' then total>=120 when 'special' then total>=300
      else false end) then return invalid; end if;
    insert into duribun.growth_book as b(space,item,pose,reaction,revision)
      values(space_id,a->>'item',a->>'pose',coalesce(a->>'reaction','heart'),1)
      on conflict(space) do update set item=excluded.item,pose=excluded.pose,
        reaction=coalesce(a->>'reaction',b.reaction),revision=b.revision+1;
  else return invalid;
  end if;
  return '{"ok":true}'::jsonb;
end $$;

revoke all on function duribun.growth_state(uuid,timestamptz),
  duribun.change_growth(uuid,text,jsonb,timestamptz)
  from public,anon,authenticated,service_role;
