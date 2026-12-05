alter table public.links
  add column icon_url text check (
    char_length(icon_url) <= 2048
    and icon_url ~* '^https://[^/?#[:space:][:cntrl:]]'
    and icon_url !~ '[[:space:][:cntrl:]]'
  );

grant insert (icon_url), update (icon_url) on public.links to authenticated;
