begin;

create table public.links (
  id bigint generated always as identity primary key,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  url text not null check (
    char_length(url) between 1 and 2048
    and url ~* '^https?://[^/?#[:space:][:cntrl:]]'
    and url !~ '[[:space:][:cntrl:]]'
  ),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade
);

alter table public.links enable row level security;

revoke all on public.links from public, anon, authenticated;
grant select on public.links to anon, authenticated;
grant insert (title, url), update (title, url), delete on public.links to authenticated;

create policy "Everyone can read links"
  on public.links for select to anon, authenticated using (true);

create policy "Guests can add their own links"
  on public.links for insert to authenticated with check ((select auth.uid()) = owner_id);

create policy "Owners can edit their links"
  on public.links for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owners can delete their links"
  on public.links for delete to authenticated using ((select auth.uid()) = owner_id);

commit;
