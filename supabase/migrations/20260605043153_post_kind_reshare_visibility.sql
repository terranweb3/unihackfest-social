alter table public.posts
add column if not exists post_kind text not null default 'original',
add column if not exists reshare_url text;

do $$
begin
  alter table public.posts
  add constraint posts_post_kind_check
  check (post_kind in ('original', 'reshare'));
exception
  when duplicate_object then null;
end $$;

alter table public.post_partner_visibility
add column if not exists published_url text,
add column if not exists published_at timestamptz;

grant select (post_kind, reshare_url) on public.posts to anon;
grant select (published_url, published_at) on public.post_partner_visibility to anon;
