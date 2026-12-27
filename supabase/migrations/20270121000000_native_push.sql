-- PUSH-02. Preserve one row per delivery endpoint so push_claim, push_finish
-- and all policy limits are shared across Web Push and Android.
alter table duribun.push_subscriptions add column native_session uuid;
create unique index push_android_token on duribun.push_subscriptions(p256dh)
  where endpoint like 'fcm:%';
create unique index push_android_binding on duribun.push_subscriptions(auth)
  where endpoint like 'fcm:%';

-- The app alone knows the installation secret. The browser supplies a fresh
-- nonce via a user-initiated intent. Neither raw secret nor cookie is stored.
create table duribun.push_android_pending (
  installation text primary key check (installation ~ '^[0-9a-f]{64}$'),
  nonce uuid not null,
  token text not null check (octet_length(token) between 20 and 4096 and token ~ '^[A-Za-z0-9_:.-]+$'),
  expires timestamptz not null
);
create index push_pending_expiry on duribun.push_android_pending(expires);
alter table duribun.push_android_pending enable row level security;
revoke all on duribun.push_android_pending from public,anon,authenticated,service_role;

create function public.push_native(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  install text := p_input->>'installation';
  ep text := 'fcm:' || install;
  token_value text := p_input->>'token';
  binding text := p_input->>'binding';
  u uuid := (p_input->>'userId')::uuid;
  sid uuid := (p_input->>'session')::uuid;
  now_at timestamptz := clock_timestamp();
  sub duribun.push_subscriptions;
  batch duribun.push_dispatch;
  wanted smallint[];
  remaining int;
  invalid jsonb := '{"error":"invalid"}';
begin
  if jsonb_typeof(p_input) is distinct from 'object'
    or (install is not null and install !~ '^[0-9a-f]{64}$') then return invalid; end if;

  if p_action='prepare' then
    delete from duribun.push_android_pending where expires<=now_at;
    if (select count(*) from duribun.push_android_pending)>=1000 then return invalid; end if;
    insert into duribun.push_android_pending values
      (install,(p_input->>'nonce')::uuid,token_value,now_at+interval '2 minutes')
    on conflict(installation) do update set
      nonce=excluded.nonce,token=excluded.token,expires=excluded.expires;
    return '{"ok":true}';
  elsif p_action='refresh' then
    if token_value is null or octet_length(token_value) not between 20 and 4096 or token_value !~ '^[A-Za-z0-9_:.-]+$' then return invalid; end if;
    update duribun.push_android_pending set token=token_value where installation=install;
    -- Never recreate an unbound installation. Rotate its delivery id to
    -- protect the new token from late UNREGISTERED responses for the old one.
    update duribun.push_subscriptions set p256dh=token_value,id=gen_random_uuid(),updated_at=now_at
      where endpoint=ep and p256dh<>token_value;
    return '{"ok":true}';
  elsif p_action='display' then
    select * into sub from duribun.push_subscriptions d where d.endpoint=ep and d.id=(p_input->>'device')::uuid;
    if not found or not exists(select from auth.sessions s where s.id=sub.native_session and s.user_id=sub.recipient)
      then return '{}'; end if;
    select * into batch from duribun.push_dispatch d where d.id=(p_input->>'id')::uuid
      and d.recipient=sub.recipient and sub.id=any(d.device_ids);
    if not found or not duribun.push_enabled(sub.recipient,batch.kind)
      or (batch.kind<>7 and extract(hour from now_at at time zone 'Asia/Seoul') not between 9 and 21)
      or batch.claimed_at < now_at - (case when batch.kind=7 then interval '1 hour' else interval '5 minutes' end)
      or duribun.push_payload(batch,now_at)='{}'::jsonb then return '{}'; end if;
    if batch.kind<=5 then
      select count(*) into remaining from duribun.push_events e
        where e.dispatch_id=batch.id and e.recipient=sub.recipient and e.space=batch.space
          and e.kind=batch.kind and e.cancelled_at is null and e.read_at is null and duribun.push_valid(e,now_at);
      if remaining=0 then return '{}'; end if;
    end if;
    return jsonb_build_object('kind',batch.kind,'count',coalesce(remaining,1),'anniversary',batch.anniversary);
  end if;

  if binding is null or binding !~ '^[0-9a-f]{64}$' then return invalid; end if;
  if p_action='nativeDetach' then
    delete from duribun.push_subscriptions where endpoint like 'fcm:%' and auth=binding;
    return '{"ok":true}';
  end if;
  perform from public.profiles where id=u for update;
  if not found or not exists(select from auth.sessions s where s.id=sid and s.user_id=u) then return invalid; end if;

  if p_action='nativeSubscribe' then
    -- Transfer transport and settings atomically. Failed/pending pairs leave
    -- the previous browser subscription and all user preferences intact.
    delete from duribun.push_android_pending where installation=install
      and nonce=(p_input->>'nonce')::uuid and expires>clock_timestamp() returning token into token_value;
    if not found then return '{"pending":true}'; end if;
    delete from duribun.push_subscriptions d where
      (d.endpoint like 'fcm:%' and (d.auth=binding or d.endpoint=ep))
      or (d.recipient=u and d.endpoint like 'https://%' and d.endpoint=p_input->>'endpoint');
    insert into duribun.push_subscriptions(recipient,endpoint,p256dh,auth,native_session)
      values(u,ep,token_value,binding,sid) returning * into sub;
  elsif p_action in ('nativeState','nativeSettings') then
    select * into sub from duribun.push_subscriptions d where d.endpoint like 'fcm:%' and d.auth=binding for update;
    if not found then return '{}'; end if;
    if sub.recipient<>u or sub.native_session<>sid then
      delete from duribun.push_subscriptions where id=sub.id;
      return '{}';
    end if;
    if ep is not null and sub.endpoint<>ep then return '{}'; end if;
  else return invalid;
  end if;
  if p_action in ('nativeSubscribe','nativeSettings') then
    if jsonb_typeof(p_input->'kinds') is distinct from 'array'
      or exists(select from jsonb_array_elements(p_input->'kinds') k where k::text !~ '^[12356]$')
      or (p_action='nativeSettings' and jsonb_typeof(p_input->'enabled') is distinct from 'boolean')
      then raise data_exception; end if;
    wanted:=array(select distinct k::smallint from jsonb_array_elements_text(p_input->'kinds') k order by 1);
    if cardinality(wanted)<>jsonb_array_length(p_input->'kinds') then raise data_exception; end if;
    insert into duribun.push_settings(recipient,enabled,kinds)
      values(u,p_action='nativeSubscribe' or (p_input->>'enabled')::boolean,wanted)
      on conflict(recipient) do update set enabled=excluded.enabled,kinds=excluded.kinds;
  end if;
  return jsonb_build_object('deviceId',sub.id);
exception when data_exception or integrity_constraint_violation then return invalid;
end $$;
revoke all on function public.push_native(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.push_native(text,jsonb) to service_role;

-- Supabase can revoke sessions even when the logout request from the
-- browser failed. Prune stale native endpoints before reserving quotas.
create or replace function public.push_claim(p_limit int default 20)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  delete from duribun.push_android_pending where expires<=clock_timestamp();
  delete from duribun.push_subscriptions d where d.endpoint like 'fcm:%'
    and not exists(select from auth.sessions s where s.id=d.native_session and s.user_id=d.recipient);
  return duribun.take_push(clock_timestamp(),p_limit);
end $$;
revoke all on function public.push_claim(int) from public,anon,authenticated;
grant execute on function public.push_claim(int) to service_role;
