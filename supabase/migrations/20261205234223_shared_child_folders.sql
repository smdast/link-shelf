begin;

alter table public.folders
  drop constraint folders_owned_parent_fkey,
  add constraint folders_parent_id_fkey foreign key (parent_id)
    references public.folders (id) on delete set null;

commit;
