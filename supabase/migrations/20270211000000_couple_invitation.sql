-- A preview is read-only. Only the existing transactional join accepts a code.
create table duribun.invitation_attempt (
    member uuid primary key references public.profiles(id) on delete cascade,
    window_start timestamptz not null, tries integer not null
);
alter table duribun.invitation_attempt enable row level security;
revoke all on duribun.invitation_attempt from public,anon,authenticated,service_role;

create function public.journal_invitation(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
    member_id uuid:=auth.uid();
    n integer;
    nickname text;
begin
    if member_id is null or p_code is null or p_code !~ '^[A-Z0-9]{6}$'
       or not exists(select from public.profiles where id=member_id)
       or exists(select from public.couple_members where user_id=member_id) then
        return '{"ok":false,"error":"invalid"}';
    end if;
    insert into duribun.invitation_attempt as a values(member_id,now(),1)
    on conflict(member) do update set
        tries=case when a.window_start < now()-interval '10 minutes' then 1 else a.tries+1 end,
        window_start=case when a.window_start < now()-interval '10 minutes' then now() else a.window_start end
    returning tries into n;
    if n>12 then return '{"ok":false,"error":"limit"}'; end if;
    select p.display_name into nickname
        from public.couples c join public.profiles p on p.id=c.invite_owner
        where c.invite_code=p_code and c.status='active'
            and exists(select from public.couple_members where couple_id=c.id and user_id=p.id)
            and (select count(*) from public.couple_members where couple_id=c.id)=1;
    if nickname is null then return '{"ok":false,"error":"not_found"}'; end if;
    return jsonb_build_object('ok',true,'sender',nickname);
end $$;
revoke all on function public.journal_invitation(text) from public,anon,service_role;
grant execute on function public.journal_invitation(text) to authenticated;
