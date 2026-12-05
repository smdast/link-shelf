begin;

alter table public.folders
  add column parent_id uuid check (parent_id <> id),
  add constraint folders_owned_parent_fkey foreign key (parent_id, owner_id)
    references public.folders (id, owner_id) on delete set null (parent_id);

create index folders_parent_lookup_idx on public.folders (parent_id, owner_id);

grant insert (parent_id) on public.folders to authenticated;

commit;
