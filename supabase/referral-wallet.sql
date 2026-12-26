-- Run once in the Supabase SQL Editor (after referrals.sql).
alter table public.referrals
  add column wallet text,                          -- where this user's referral earnings are paid
  add column can_enter boolean not null default false; -- was new, so may enter a code
