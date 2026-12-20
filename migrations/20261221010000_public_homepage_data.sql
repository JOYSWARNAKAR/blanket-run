create policy "public_read_open_request_previews"
  on public.donation_requests for select to anon
  using (status = 'open');

grant select (id, item, category, area, quantity, urgency, created_at)
  on table public.donation_requests to anon;

create view public.community_impact
  with (security_barrier = true)
as
select
  coalesce(sum(quantity) filter (where status = 'delivered'), 0)::bigint as total_donations,
  count(*) filter (where status = 'open')::bigint as active_requests,
  count(distinct claimed_by) filter (where claimed_by is not null)::bigint as volunteers,
  count(*) filter (where status = 'delivered')::bigint as completed_deliveries
from public.donation_requests;

revoke all on public.community_impact from public;
grant select on public.community_impact to anon, authenticated;
