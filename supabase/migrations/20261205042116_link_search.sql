begin;

create function public.search_links(search_term text, in_folder uuid, only_unfiled boolean)
returns setof public.links
language sql stable security invoker
set search_path = ''
as $$
  with recursive branch(id) as (
    select in_folder where in_folder is not null
    union
    select f.id from public.folders as f join branch as b on f.parent_id = b.id
  )
  select l.*
  from public.links as l
  cross join (select lower(left(btrim(search_term), 120)) as term) as q
  where q.term <> ''
    and (case
      when only_unfiled then l.folder_id is null
      when in_folder is not null then l.folder_id in (select id from branch)
      else true
    end)
    and (
      strpos(lower(l.title), q.term) > 0
      or strpos(lower(coalesce(l.description, '')), q.term) > 0
      or strpos(lower(l.url), q.term) > 0
    );
$$;

revoke all on function public.search_links(text, uuid, boolean) from public;
grant execute on function public.search_links(text, uuid, boolean) to anon, authenticated;

commit;
