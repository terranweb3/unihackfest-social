insert into public.profiles (id, email, full_name, app_role)
select
  users.id,
  lower(users.email),
  coalesce(
    users.raw_user_meta_data ->> 'full_name',
    split_part(users.email, '@', 1)
  ),
  case
    when lower(users.email) = 'terran@corelia.academy' then 'admin'::public.app_role
    else 'partner'::public.app_role
  end
from auth.users
where users.email is not null
on conflict (id) do update
set email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    app_role = case
      when lower(excluded.email) = 'terran@corelia.academy' then 'admin'::public.app_role
      else public.profiles.app_role
    end;
