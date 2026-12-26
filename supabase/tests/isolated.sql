-- Only for a fresh disposable PostgreSQL instance. Never run against Supabase.
create role authenticated; create role anon; create role service_role;
create schema extensions; create schema auth; create schema storage;
-- Realtime fixture for disposable PostgreSQL. No socket or external delivery.
create schema realtime;
create table realtime.messages(
  topic text not null, extension text not null, event text, payload jsonb, private boolean
);
alter table realtime.messages enable row level security;
grant usage on schema realtime to authenticated,anon;
grant select,insert,update,delete on realtime.messages to authenticated,anon;
-- Intentionally permissive baseline to test namespace isolation.
create policy fixture_allow_all on realtime.messages for all using(true) with check(true);
create function realtime.topic() returns text language sql stable as $$
  select current_setting('realtime.topic',true)
$$;
create function realtime.send(payload jsonb,event text,topic text,private boolean)
returns void language plpgsql as $$
begin
  if current_setting('test.realtime_down',true)='on' then raise exception 'fixture outage'; end if;
  insert into realtime.messages(topic,extension,event,payload,private) values($3,'broadcast',$2,$1,$4);
end $$;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
create table auth.users(id uuid primary key);
create table storage.buckets(id text primary key,name text,public boolean);
create table storage.objects(bucket_id text,name text,owner uuid,primary key(bucket_id,name));
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth,storage to authenticated,anon;
grant select on storage.objects to authenticated,anon;
alter default privileges in schema public grant all on tables to authenticated,anon;
alter default privileges in schema public grant execute on functions to authenticated,anon;
