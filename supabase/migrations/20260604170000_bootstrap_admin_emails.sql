-- Bootstrap admin emails: new Auth users with these addresses get app_role = admin.
create or replace function app_private.is_bootstrap_admin_email(p_email text)
returns boolean
language sql
immutable
as $$
  select lower(coalesce(p_email, '')) = any (
    array[
      'terran@corelia.academy',
      'buingockhanh08032003@gmail.com'
    ]::text[]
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
      when app_private.is_bootstrap_admin_email(new.email) then 'admin'::public.app_role
      else 'partner'::public.app_role
    end
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = excluded.full_name,
      app_role = case
        when app_private.is_bootstrap_admin_email(excluded.email) then 'admin'::public.app_role
        else public.profiles.app_role
      end;

  return new;
end;
$$;

-- Backfill / promote existing Auth users.
insert into public.profiles (id, email, full_name, app_role)
select
  users.id,
  lower(users.email),
  coalesce(
    users.raw_user_meta_data ->> 'full_name',
    split_part(users.email, '@', 1)
  ),
  case
    when app_private.is_bootstrap_admin_email(users.email) then 'admin'::public.app_role
    else 'partner'::public.app_role
  end
from auth.users
where users.email is not null
on conflict (id) do update
set email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    app_role = case
      when app_private.is_bootstrap_admin_email(excluded.email) then 'admin'::public.app_role
      else public.profiles.app_role
    end;

update public.profiles
set app_role = 'admin'
where app_private.is_bootstrap_admin_email(email);
