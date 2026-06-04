alter table public.post_assets
  add column if not exists asset_type text not null default 'image';

alter table public.post_assets
  drop constraint if exists post_assets_asset_type_check;

alter table public.post_assets
  add constraint post_assets_asset_type_check
  check (asset_type in ('image', 'video'));
