alter table public.post_partner_visibility
add column if not exists review_status text not null default 'pending',
add column if not exists review_note text,
add column if not exists reviewed_at timestamptz,
add column if not exists cross_mkt_required boolean not null default false,
add column if not exists cross_mkt_done_at timestamptz;

do $$
begin
  alter table public.post_partner_visibility
  add constraint post_partner_visibility_review_status_check
  check (review_status in ('pending', 'approved', 'needs_changes'));
exception
  when duplicate_object then null;
end $$;

grant select (
  review_status,
  review_note,
  reviewed_at,
  cross_mkt_required,
  cross_mkt_done_at
) on public.post_partner_visibility to anon;
