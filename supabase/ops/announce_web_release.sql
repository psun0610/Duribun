-- Run once only after the production alias and /build.txt have been verified.
-- No push, private data or version in the message. The browser independently
-- validates the current public build and all local idle conditions.
do $$
declare topic_id uuid;
begin
  for topic_id in select id from public.couples where status='active' loop
    perform realtime.send('{}'::jsonb,'release','journal:'||topic_id::text,true);
  end loop;
end $$;
