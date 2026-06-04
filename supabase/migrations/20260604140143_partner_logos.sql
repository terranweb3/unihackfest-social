alter table public.partners
add column if not exists logo_url text;

grant select (logo_url) on public.partners to anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'partner-logos',
  'partner-logos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public read partner logos"
on storage.objects
for select
to public
using (bucket_id = 'partner-logos');

create policy "Admins upload partner logos"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'partner-logos'
  and app_private.current_user_is_admin()
);

create policy "Admins update partner logos"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'partner-logos'
  and app_private.current_user_is_admin()
)
with check (
  bucket_id = 'partner-logos'
  and app_private.current_user_is_admin()
);

create policy "Admins delete partner logos"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'partner-logos'
  and app_private.current_user_is_admin()
);
