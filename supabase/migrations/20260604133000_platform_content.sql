alter table public.posts
add column if not exists platform_content jsonb not null default '{}'::jsonb;

alter table public.posts disable trigger enforce_partner_post_update;

with first_platform as (
  select distinct on (pp.post_id)
    pp.post_id,
    p.platform_key
  from public.post_platforms pp
  join public.platforms p on p.id = pp.platform_id
  order by pp.post_id, p.platform_key
)
update public.posts posts
set platform_content = jsonb_build_object(
  first_platform.platform_key,
  jsonb_build_object(
    'caption',
    nullif(coalesce(posts.content_vi, posts.content_en, ''), '')
  )
)
from first_platform
where posts.id = first_platform.post_id
  and posts.platform_content = '{}'::jsonb
  and nullif(coalesce(posts.content_vi, posts.content_en, ''), '') is not null;

alter table public.posts enable trigger enforce_partner_post_update;
