-- Run once in the Supabase SQL Editor (after setup.sql).
create table public.referrals (
  user_id     text primary key,         -- Privy user ID
  code        text not null unique,
  referred_by text references public.referrals(user_id),
  created_at  timestamptz not null default now()
);
create index referrals_referred_by on public.referrals (referred_by);

-- No policies: browsers get no access, only our server does.
alter table public.referrals enable row level security;
grant select, insert, update, delete on public.referrals to service_role;
