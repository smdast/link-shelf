begin;

alter table public.links
  drop constraint links_owned_folder_fkey,
  add constraint links_folder_id_fkey foreign key (folder_id)
    references public.folders (id) on delete set null;

commit;
