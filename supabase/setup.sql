-- Run once in the Supabase SQL Editor.
create table public.user_data (
  user_id    text primary key,          -- Privy user ID
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- No policies: browsers get no access, only our server does.
alter table public.user_data enable row level security;
grant select, insert, update, delete on public.user_data to service_role;

-- Private storage for profile pictures, max 200 KB each.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 204800, array['image/jpeg']);
