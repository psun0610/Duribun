-- Decoration is optional: a visit belongs to a day by its visit_date alone.
-- Store only user text and local identifiers. Removed visits/photos are
-- projected out again on every read with the existing visibility rules.
create table duribun.day_notes (
    space uuid not null references public.couples on delete cascade,
    day date not null,
    title text not null check (length(title)<=40),
    line text not null check (length(line)<=150),
    cover uuid references duribun.photos(id) on delete set null,
    visit_order uuid[] not null,
    revision bigint not null check (revision>0),
    primary key(space,day)
);
alter table duribun.day_notes enable row level security;
revoke all on duribun.day_notes from public, anon, authenticated, service_role;

create function public.journal_days(p_space uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
    viewer_uid uuid := auth.uid();
    requested_day date;
    day_note duribun.day_notes;
    chosen uuid;
    ordered uuid[];
    body jsonb;
    counts record;
    invalid jsonb := '{"ok":false,"error":"invalid"}';
    stale jsonb := '{"ok":false,"error":"stale"}';
begin
    if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>100000
      or not coalesce(p_data->>'op' in ('read','save'),false) then return invalid; end if;
    -- Serialize saves with place changes, disconnects and the other partner.
    if p_data->>'op'='save' then
        perform 1 from public.couples where id=p_space and exists (
            select from public.couple_members m where m.couple_id=p_space and m.user_id=viewer_uid
        ) for update;
    end if;
    if viewer_uid is null or not exists (
        select from public.couples c join public.couple_members m on m.couple_id=c.id
        where c.id=p_space and c.status='active' and m.user_id=viewer_uid
          and exists (select from public.couple_members b where b.couple_id=c.id and b.user_id<>viewer_uid)
    ) then return '{"ok":false,"error":"forbidden"}'; end if;

    if p_data->>'op'='save' then
        if p_data - array['op','date','title','line','order','cover','revision','visits'] <> '{}'::jsonb
          or jsonb_typeof(p_data->'title') is distinct from 'string'
          or jsonb_typeof(p_data->'line') is distinct from 'string'
          or length(p_data->>'title')>40 or length(p_data->>'line')>150
          or jsonb_typeof(p_data->'order') is distinct from 'array'
          or jsonb_typeof(p_data->'visits') is distinct from 'array'
          or not coalesce(p_data->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$',false)
          or not coalesce(p_data->>'revision' ~ '^[0-9]+$',false) then return invalid; end if;
        requested_day := (p_data->>'date')::date;
        select * into day_note from duribun.day_notes where space=p_space and day=requested_day;
        if coalesce(day_note.revision,0)<>(p_data->>'revision')::bigint then return stale; end if;

        -- Require a complete and current visit set even in a time-only edit.
        -- Nothing has been mutated before ownership and version checks pass.
        select count(*) as n,count(distinct x.id) as unique_n,
               count(cp.id) as matched,
               count(*) filter(where x.time is not null and x.time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') as bad_time
        into counts
        from jsonb_to_recordset(p_data->'visits') x(id uuid,version int,"time" text)
        left join public.couple_places cp on cp.id=x.id and cp.couple_id=p_space
          and cp.removed_at is null and cp.kind='visited' and cp.visit_date=requested_day and cp.revision=x.version;
        if counts.bad_time>0 or counts.n=0 or counts.n<>counts.unique_n then return invalid; end if;
        if counts.n<>counts.matched or counts.n<>(select count(*) from public.couple_places cp
          where cp.couple_id=p_space and cp.visit_date=requested_day and cp.kind='visited' and cp.removed_at is null)
          then return stale; end if;

        ordered := array(select jsonb_array_elements_text(p_data->'order')::uuid);
        if cardinality(ordered)>0 and (cardinality(ordered)<>counts.n or
          (select count(distinct cp.id) from public.couple_places cp where cp.id=any(ordered)
            and cp.couple_id=p_space and cp.kind='visited' and cp.removed_at is null and cp.visit_date=requested_day)<>counts.n)
          then return invalid; end if;
        chosen := day_note.cover;
        if p_data?'cover' then
            chosen := (p_data->>'cover')::uuid;
            if chosen is not null and not exists (
                select from duribun.ordered_photos f join duribun.entries e on e.id=f.place
                where f.id=chosen and e.couple_id=p_space and e.kind='visited' and e.visit_date=requested_day
            ) then return invalid; end if;
        end if;
        update public.couple_places cp set visit_time=x.time::time, revision=cp.revision+1
        from jsonb_to_recordset(p_data->'visits') x(id uuid,"time" text)
        where cp.id=x.id and cp.couple_id=p_space and cp.visit_time is distinct from x.time::time;
        insert into duribun.day_notes(space,day,title,line,cover,visit_order,revision)
          values(p_space,requested_day,btrim(p_data->>'title'),btrim(p_data->>'line'),chosen,ordered,1)
          on conflict(space,day) do update set title=excluded.title,line=excluded.line,cover=excluded.cover,
            visit_order=excluded.visit_order,revision=duribun.day_notes.revision+1;
        begin
            perform realtime.send('{"kind":"places"}'::jsonb,'changed','journal:'||p_space::text,true);
        exception when others then
            raise warning 'day change unavailable (SQLSTATE %)',sqlstate;
        end;
    end if;

    select coalesce(jsonb_object_agg(d.day::text,jsonb_build_object(
      'date',d.day,'title',d.title,'line',d.line,'revision',d.revision,
      'cover',(select f.id from duribun.ordered_photos f join duribun.entries e on e.id=f.place
               where f.id=d.cover and e.couple_id=p_space and e.kind='visited' and e.visit_date=d.day),
      'order',array(select e.id from unnest(d.visit_order) with ordinality x(id,num)
                     join duribun.entries e on e.id=x.id and e.couple_id=p_space and e.visit_date=d.day and e.kind='visited'
                     order by x.num)
    )), '{}'::jsonb) into body
    from duribun.day_notes d where d.space=p_space
      and (requested_day is null or d.day=requested_day)
      and exists(select from duribun.entries e where e.visit_date=d.day and e.couple_id=d.space and e.kind='visited');
    return jsonb_build_object('ok',true,'notes',body);
exception when data_exception then
    return invalid;
end $$;
revoke all on function public.journal_days(uuid,jsonb) from public,anon;
grant execute on function public.journal_days(uuid,jsonb) to authenticated;
