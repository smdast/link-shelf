begin;

create table public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60 and name ~ '[^[:space:]]'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  unique (id, owner_id)
);

create unique index folders_owner_name_idx on public.folders (owner_id, lower(btrim(name)));

alter table public.folders enable row level security;

revoke all on public.folders from public, anon, authenticated;
grant select on public.folders to anon, authenticated;
grant insert (name), update (name), delete on public.folders to authenticated;

create policy "Everyone can read folders"
  on public.folders for select to anon, authenticated using (true);

create policy "Guests can create their own folders"
  on public.folders for insert to authenticated with check ((select auth.uid()) = owner_id);

create policy "Owners can rename their own folders"
  on public.folders for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owners can delete their own folders"
  on public.folders for delete to authenticated using ((select auth.uid()) = owner_id);

alter table public.links
  add column description text check (char_length(description) <= 500),
  add column folder_id uuid,
  add constraint links_owned_folder_fkey foreign key (folder_id, owner_id)
    references public.folders (id, owner_id) on delete set null (folder_id);

create index links_folder_lookup_idx on public.links (folder_id, id desc);

grant insert (description, folder_id), update (description, folder_id) on public.links to authenticated;

commit;
