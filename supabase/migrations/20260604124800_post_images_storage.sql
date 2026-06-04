insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-images',
  'post-images',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public read post images"
on storage.objects
for select
to public
using (bucket_id = 'post-images');

create policy "Admins upload post images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'post-images'
  and app_private.current_user_is_admin()
);

create policy "Admins update post images"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'post-images'
  and app_private.current_user_is_admin()
)
with check (
  bucket_id = 'post-images'
  and app_private.current_user_is_admin()
);

create policy "Admins delete post images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'post-images'
  and app_private.current_user_is_admin()
);
