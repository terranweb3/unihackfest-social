alter table public.posts
add column if not exists published_url text,
add column if not exists published_at timestamptz;

grant select (
  published_url,
  published_at
) on public.posts to anon;
