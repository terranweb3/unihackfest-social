create schema if not exists app_private;

create type public.app_role as enum ('admin', 'partner');
create type public.post_status as enum ('draft', 'scheduled');

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  contact_email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  app_role public.app_role not null default 'partner',
  primary_partner_id uuid references public.partners(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partner_role_labels (
  id uuid primary key default gen_random_uuid(),
  name_vi text not null,
  name_en text not null,
  color text not null default '#171717',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name_vi),
  unique (name_en)
);

create table public.partner_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  role_label_id uuid references public.partner_role_labels(id) on delete set null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, partner_id)
);

create table public.platforms (
  id uuid primary key default gen_random_uuid(),
  platform_key text not null unique,
  name text not null,
  is_preset boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content_vi text not null default '',
  content_en text not null default '',
  internal_notes text,
  status public.post_status not null default 'draft',
  scheduled_at timestamptz,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scheduled_posts_have_time check (
    status = 'draft' or scheduled_at is not null
  )
);

create table public.post_platforms (
  post_id uuid not null references public.posts(id) on delete cascade,
  platform_id uuid not null references public.platforms(id) on delete restrict,
  primary key (post_id, platform_id)
);

create table public.post_partner_visibility (
  post_id uuid not null references public.posts(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  can_edit_draft boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (post_id, partner_id)
);

create table public.post_assets (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  asset_url text not null,
  description text,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_app_role_idx on public.profiles(app_role);
create index profiles_primary_partner_id_idx on public.profiles(primary_partner_id);
create index partner_memberships_user_id_idx on public.partner_memberships(user_id);
create index partner_memberships_partner_id_idx on public.partner_memberships(partner_id);
create index posts_status_scheduled_at_idx on public.posts(status, scheduled_at);
create index post_partner_visibility_partner_id_idx on public.post_partner_visibility(partner_id);
create index post_assets_post_id_sort_order_idx on public.post_assets(post_id, sort_order);

create or replace function app_private.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger partners_set_updated_at
before update on public.partners
for each row execute function app_private.set_updated_at();

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function app_private.set_updated_at();

create trigger partner_role_labels_set_updated_at
before update on public.partner_role_labels
for each row execute function app_private.set_updated_at();

create trigger partner_memberships_set_updated_at
before update on public.partner_memberships
for each row execute function app_private.set_updated_at();

create trigger platforms_set_updated_at
before update on public.platforms
for each row execute function app_private.set_updated_at();

create trigger posts_set_updated_at
before update on public.posts
for each row execute function app_private.set_updated_at();

create trigger post_assets_set_updated_at
before update on public.post_assets
for each row execute function app_private.set_updated_at();

create or replace function app_private.current_user_is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and app_role = 'admin'
  );
$$;

create or replace function app_private.current_user_partner_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select primary_partner_id
  from public.profiles
  where id = auth.uid()
    and primary_partner_id is not null
  union
  select partner_id
  from public.partner_memberships
  where user_id = auth.uid();
$$;

create or replace function app_private.post_is_shared_with_current_user(post_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.post_partner_visibility ppv
    where ppv.post_id = $1
      and ppv.partner_id in (
        select app_private.current_user_partner_ids()
      )
  );
$$;

create or replace function app_private.current_user_can_edit_post_draft(post_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.posts p
    join public.post_partner_visibility ppv on ppv.post_id = p.id
    where p.id = $1
      and p.status = 'draft'
      and ppv.can_edit_draft
      and ppv.partner_id in (
        select app_private.current_user_partner_ids()
      )
  );
$$;

create or replace function app_private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, app_role)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case
      when lower(new.email) = 'terran@corelia.academy' then 'admin'::public.app_role
      else 'partner'::public.app_role
    end
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = excluded.full_name,
      app_role = case
        when lower(excluded.email) = 'terran@corelia.academy' then 'admin'::public.app_role
        else public.profiles.app_role
      end;

  return new;
end;
$$;

create or replace function app_private.enforce_partner_post_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if app_private.current_user_is_admin() then
    return new;
  end if;

  if not app_private.current_user_can_edit_post_draft(old.id) then
    raise exception 'Only admins or shared draft partners can update posts.';
  end if;

  if old.title is distinct from new.title
    or old.status is distinct from new.status
    or old.scheduled_at is distinct from new.scheduled_at
    or old.timezone is distinct from new.timezone
    or old.created_by is distinct from new.created_by
    or old.created_at is distinct from new.created_at
  then
    raise exception 'Partners can update content fields only.';
  end if;

  new.updated_by = auth.uid();
  return new;
end;
$$;

create or replace function app_private.enforce_partner_asset_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if app_private.current_user_is_admin() then
    return new;
  end if;

  if not app_private.current_user_can_edit_post_draft(old.post_id) then
    raise exception 'Only admins or shared draft partners can update post assets.';
  end if;

  if old.post_id is distinct from new.post_id
    or old.asset_url is distinct from new.asset_url
    or old.sort_order is distinct from new.sort_order
    or old.created_at is distinct from new.created_at
  then
    raise exception 'Partners can update asset descriptions and notes only.';
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function app_private.handle_new_auth_user();

create trigger enforce_partner_post_update
before update on public.posts
for each row execute function app_private.enforce_partner_post_update();

create trigger enforce_partner_asset_update
before update on public.post_assets
for each row execute function app_private.enforce_partner_asset_update();

revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;
grant execute on function app_private.current_user_is_admin() to authenticated;
grant execute on function app_private.current_user_partner_ids() to authenticated;
grant execute on function app_private.post_is_shared_with_current_user(uuid) to authenticated;
grant execute on function app_private.current_user_can_edit_post_draft(uuid) to authenticated;

alter table public.partners enable row level security;
alter table public.profiles enable row level security;
alter table public.partner_role_labels enable row level security;
alter table public.partner_memberships enable row level security;
alter table public.platforms enable row level security;
alter table public.posts enable row level security;
alter table public.post_platforms enable row level security;
alter table public.post_partner_visibility enable row level security;
alter table public.post_assets enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;

create policy "Admins manage partners"
on public.partners
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners view their organizations"
on public.partners
for select
to authenticated
using (
  id in (select app_private.current_user_partner_ids())
);

create policy "Users view own profile"
on public.profiles
for select
to authenticated
using (id = auth.uid() or app_private.current_user_is_admin());

create policy "Admins manage profiles"
on public.profiles
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Admins manage partner role labels"
on public.partner_role_labels
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners read their role labels"
on public.partner_role_labels
for select
to authenticated
using (
  id in (
    select role_label_id
    from public.partner_memberships
    where user_id = auth.uid()
      and role_label_id is not null
  )
);

create policy "Admins manage memberships"
on public.partner_memberships
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners view own memberships"
on public.partner_memberships
for select
to authenticated
using (user_id = auth.uid());

create policy "Admins manage platforms"
on public.platforms
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Authenticated users view active platforms"
on public.platforms
for select
to authenticated
using (is_active);

create policy "Admins manage posts"
on public.posts
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners view shared posts"
on public.posts
for select
to authenticated
using (app_private.post_is_shared_with_current_user(id));

create policy "Partners edit shared draft content"
on public.posts
for update
to authenticated
using (app_private.current_user_can_edit_post_draft(id))
with check (
  app_private.current_user_can_edit_post_draft(id)
  and status = 'draft'
);

create policy "Admins manage post platforms"
on public.post_platforms
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners view shared post platforms"
on public.post_platforms
for select
to authenticated
using (app_private.post_is_shared_with_current_user(post_id));

create policy "Admins manage post visibility"
on public.post_partner_visibility
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners view own post visibility"
on public.post_partner_visibility
for select
to authenticated
using (
  partner_id in (select app_private.current_user_partner_ids())
);

create policy "Admins manage post assets"
on public.post_assets
for all
to authenticated
using (app_private.current_user_is_admin())
with check (app_private.current_user_is_admin());

create policy "Partners view shared post assets"
on public.post_assets
for select
to authenticated
using (app_private.post_is_shared_with_current_user(post_id));

create policy "Partners edit shared draft asset notes"
on public.post_assets
for update
to authenticated
using (app_private.current_user_can_edit_post_draft(post_id))
with check (app_private.current_user_can_edit_post_draft(post_id));

insert into public.platforms (platform_key, name, is_preset)
values
  ('facebook', 'Facebook', true),
  ('x', 'X', true),
  ('linkedin', 'LinkedIn', true),
  ('tiktok', 'TikTok', true),
  ('instagram', 'Instagram', true),
  ('website', 'Website', true)
on conflict (platform_key) do update
set name = excluded.name,
    is_preset = true,
    is_active = true;

insert into public.partner_role_labels (name_vi, name_en, color)
values
  ('Nhà tài trợ', 'Sponsor', '#0f766e'),
  ('Trường học', 'School', '#2563eb'),
  ('Truyền thông', 'Media', '#9333ea'),
  ('Cộng đồng', 'Community', '#ea580c')
on conflict do nothing;
