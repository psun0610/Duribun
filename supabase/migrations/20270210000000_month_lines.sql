-- One private line for the couple. Never included in shared posts.
create table duribun.month_lines (
    space uuid not null references public.couples on delete cascade,
    month_key text not null check (month_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    line text not null check(length(line)<=150),
    revision integer not null check(revision>0),
    primary key(space,month_key)
);
alter table duribun.month_lines enable row level security;
revoke all on duribun.month_lines from public, anon, authenticated, service_role;
create function public.journal_month(p_space uuid,p_month text,p_line text default null,p_revision integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
    member_id uuid:=auth.uid();
    current_note duribun.month_lines;
begin
    if p_month is null or p_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or length(p_line)>150
        or (p_line is not null and p_revision is null) then
        return '{"ok":false,"error":"invalid"}';
    end if;
    perform 1 from public.couples c where c.id=p_space and c.status='active'
        and exists(select from public.couple_members m where m.couple_id=c.id and m.user_id=member_id)
        and exists(select from public.couple_members m where m.couple_id=c.id and m.user_id<>member_id)
        for update;
    if not found then return '{"ok":false,"error":"forbidden"}'; end if;
    select * into current_note from duribun.month_lines where space=p_space and month_key=p_month;
    if p_line is not null then
        if p_revision<>coalesce(current_note.revision,0) then return '{"ok":false,"error":"stale"}'; end if;
        insert into duribun.month_lines values (p_space,p_month,btrim(p_line),p_revision+1)
        on conflict(space,month_key) do update set line=excluded.line,revision=excluded.revision
        returning * into current_note;
    end if;
    return jsonb_build_object('ok',true,'line',coalesce(current_note.line,''),'revision',coalesce(current_note.revision,0));
end $$;
revoke all on function public.journal_month(uuid,text,text,integer) from public,anon,service_role;
grant execute on function public.journal_month(uuid,text,text,integer) to authenticated;
