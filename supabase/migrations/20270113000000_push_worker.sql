-- PUSH-01. pg_net waits for the transaction to commit, so rolled-back actions never send.
-- Use an expiring single-use ticket instead of placing a service key in cron or request logs.
create table duribun.push_tickets (
    id uuid primary key default gen_random_uuid(),
    expires_at timestamptz not null default (clock_timestamp() + interval '2 minutes')
);
alter table duribun.push_tickets enable row level security;
revoke all on duribun.push_tickets from public, anon, authenticated, service_role;

create function public.push_redeem(p_ticket uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
    delete from duribun.push_tickets where id=p_ticket and expires_at>clock_timestamp();
    return found;
end $$;
revoke all on function public.push_redeem(uuid) from public, anon, authenticated, service_role;
grant execute on function public.push_redeem(uuid) to service_role;

create function duribun.push_wake(urgent boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
    delete from duribun.push_tickets where expires_at <= clock_timestamp();
    if not urgent and not duribun.push_due() then return; end if;
    insert into duribun.push_tickets default values returning id into ticket;
    perform net.http_post(
        url := 'https://duribun.vercel.app/api/push/dispatch',
        headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||ticket),
        body := '{}'::jsonb, timeout_milliseconds := 45000
    );
end $$;
revoke all on function duribun.push_wake(boolean) from public, anon, authenticated, service_role;

create function duribun.push_status_wake() returns trigger
language plpgsql security definer set search_path='' as $$
begin
    perform duribun.push_wake(true);
    return new;
exception when others then
    -- A missed wakeup is recovered by the minute task. Never fail a disconnect.
    raise warning 'PUSH-01 wakeup unavailable, queued for retry';
    return new;
end $$;
revoke all on function duribun.push_status_wake() from public, anon, authenticated, service_role;

-- The disposable PGlite fixture has neither extension. Require both on a real server.
do $activate$
begin
    if not exists (select from pg_available_extensions where name='pg_net')
       and current_setting('test.uid',true) is not null then return; end if;
    create extension if not exists pg_cron;
    create extension if not exists pg_net with schema extensions;
    create trigger push_wake_urgent after insert on duribun.push_events
        for each row when (new.kind=7 and new.due_at is not null)
        execute function duribun.push_status_wake();
    perform cron.schedule('duribun-push-v1','* * * * *','select duribun.push_wake()');
end $activate$;
