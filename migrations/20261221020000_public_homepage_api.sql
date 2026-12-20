drop view public.community_impact;

revoke select (id, item, category, area, quantity, urgency, created_at)
  on table public.donation_requests from anon;

grant select (id, item, category, area, quantity, urgency, status, created_at)
  on table public.donation_requests to anon;

create view public.featured_requests_public
  with (security_barrier = true, security_invoker = true)
as
select id, item, category, area, quantity, urgency, created_at
from public.donation_requests
where status = 'open';

grant select on public.featured_requests_public to anon;

create function public.community_impact()
returns table (
  total_donations bigint,
  active_requests bigint,
  volunteers bigint,
  completed_deliveries bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $impact$
  select
    coalesce(sum(quantity) filter (where status = 'delivered'), 0)::bigint,
    count(*) filter (where status = 'open')::bigint,
    count(distinct claimed_by) filter (where claimed_by is not null)::bigint,
    count(*) filter (where status = 'delivered')::bigint
  from public.donation_requests
$impact$;

revoke all on function public.community_impact() from public;
grant execute on function public.community_impact() to anon, authenticated;
