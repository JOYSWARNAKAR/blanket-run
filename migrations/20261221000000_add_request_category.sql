alter table public.donation_requests
  add column category text not null default 'other'
  check (category in ('winter', 'clothing', 'food', 'other'));

update public.donation_requests
set category = case lower(trim(item))
  when 'blankets' then 'winter'
  when 'winter kits' then 'winter'
  when 'warm clothes' then 'clothing'
  when 'hot meals' then 'food'
  else 'other'
end;
