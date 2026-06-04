grant usage on schema public to anon;

grant select (
  id,
  name,
  slug
) on public.partners to anon;

grant select (
  id,
  platform_key,
  name,
  is_preset,
  is_active
) on public.platforms to anon;

grant select (
  id,
  title,
  content_vi,
  content_en,
  platform_content,
  status,
  scheduled_at,
  timezone,
  created_at,
  updated_at
) on public.posts to anon;

grant select (
  post_id,
  platform_id
) on public.post_platforms to anon;

grant select (
  post_id,
  partner_id,
  can_edit_draft
) on public.post_partner_visibility to anon;

grant select (
  id,
  post_id,
  asset_url,
  description,
  note,
  sort_order,
  created_at,
  updated_at
) on public.post_assets to anon;

create policy "Public read partners"
on public.partners
for select
to anon
using (true);

create policy "Public read active platforms"
on public.platforms
for select
to anon
using (is_active);

create policy "Public read scheduled posts"
on public.posts
for select
to anon
using (true);

create policy "Public read post platforms"
on public.post_platforms
for select
to anon
using (true);

create policy "Public read post visibility"
on public.post_partner_visibility
for select
to anon
using (true);

create policy "Public read post assets"
on public.post_assets
for select
to anon
using (true);
