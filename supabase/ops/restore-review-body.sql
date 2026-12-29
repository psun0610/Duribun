-- One-time correction. Rehearse inside BEGIN / ROLLBACK first. Review counts
-- before COMMIT. The migration does not keep a copy of the discarded text.
-- Match only an imported score marker at the start of a line. Multiple
-- markers, unrecognised formats and blank replacements are left untouched.
with candidates as materialized (
    select id, one_line_review as original,
           btrim((regexp_match(one_line_review,
               $marker$(?:^|\n)\[예전 후기[ \t]+(?:·[ \t]*)?(?:[0-4](?:\.[0-9])?|5(?:\.0)?)(?:[ \t]*→[ \t]*(?:[0-4](?:\.[0-9])?|5(?:\.0)?))?점\](.*)$marker$
           ))[1], E' \r\n\t') as restored
      from public.reviews
     where one_line_review like '%[예전 후기%'
), changed as (
    update public.reviews r
       set one_line_review=c.restored
      from candidates c
     where r.id=c.id and r.one_line_review=c.original
       and c.restored <> '' and c.restored ~ '[^[:space:]]'
       and array_length(string_to_array(c.original,'[예전 후기'),1)=2
    returning r.id
)
select count(*) as candidates, count(changed.id) as replaced,
       count(*) - count(changed.id) as skipped
  from candidates left join changed using(id);
