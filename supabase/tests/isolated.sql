-- Only for a fresh disposable PostgreSQL instance. Never run against Supabase.
create role authenticated; create role anon; create role service_role;
create schema extensions; create schema auth; create schema storage;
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
