create table public.donation_requests (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default auth.uid()
              references auth."user"(id) on delete cascade,
  item        text not null,
  area        text not null,
  quantity    integer not null default 1 check (quantity between 1 and 100),
  urgency     text not null default 'normal'
              check (urgency in ('low', 'normal', 'urgent')),
  note        text,
  status      text not null default 'open'
              check (status in ('open', 'claimed', 'delivered')),
  claimed_by  text references auth."user"(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index donation_requests_status_created_idx
  on public.donation_requests (status, created_at desc);

alter table public.donation_requests enable row level security;

-- All signed-in members can see the neighbourhood board.
create policy "members_read_requests"
  on public.donation_requests for select to authenticated
  using (true);

-- A member can create requests only in their own name.
create policy "members_create_own_requests"
  on public.donation_requests for insert to authenticated
  with check ((select auth.uid()) = owner_id);

-- An open request can be claimed; the claimant can complete or release it.
-- The request owner can also clear a claim on their own request.
create policy "members_claim_or_complete_requests"
  on public.donation_requests for update to authenticated
  using (
    status = 'open'
    or claimed_by = (select auth.uid())
    or owner_id = (select auth.uid())
  )
  with check (
    claimed_by is null
    or claimed_by = (select auth.uid())
    or owner_id = (select auth.uid())
  );

-- Restrict updates to workflow fields, not the original request details.
grant select, insert on public.donation_requests to authenticated;
grant update (status, claimed_by) on public.donation_requests to authenticated;
