-- ShelfWise database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Safe to run once on a fresh project.

-- Places (Home, Cabin, ...)
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

-- Fridges and freezers inside a place
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  location_id uuid not null references public.locations on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null default 'fridge' check (kind in ('fridge', 'freezer')),
  created_at timestamptz not null default now()
);

-- Food inside a fridge or freezer
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  unit_id uuid not null references public.units on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null default 'other'
    check (category in ('meat', 'seafood', 'produce', 'dairy', 'prepared', 'frozen', 'drinks', 'other')),
  quantity numeric not null default 1 check (quantity > 0 and quantity < 10000),
  unit_label text check (unit_label is null or char_length(unit_label) <= 20),
  added_on date not null default current_date,
  expires_on date,
  created_at timestamptz not null default now()
);

-- Shopping list
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- History of what was used or thrown out
create table if not exists public.usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_name text not null,
  quantity numeric not null,
  action text not null check (action in ('used', 'tossed')),
  created_at timestamptz not null default now()
);

-- One row per AI request, used for the daily limit that keeps costs down
create table if not exists public.ai_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);

create index if not exists units_location_idx on public.units (location_id);
create index if not exists units_user_idx on public.units (user_id);
create index if not exists items_unit_idx on public.items (unit_id);
create index if not exists items_user_idx on public.items (user_id);
create index if not exists locations_user_idx on public.locations (user_id);
create index if not exists shopping_user_idx on public.shopping_items (user_id);
create index if not exists usage_user_idx on public.usage_log (user_id);
create index if not exists ai_calls_user_day_idx on public.ai_calls (user_id, created_at);

-- Let signed-in users reach these tables. Newer Supabase projects don't do this automatically.
-- Row level security below still limits each person to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.locations, public.units, public.items, public.shopping_items, public.usage_log to authenticated;
grant select, insert on public.ai_calls to authenticated;

-- Row level security: every person only sees and changes their own rows.
alter table public.locations enable row level security;
alter table public.units enable row level security;
alter table public.items enable row level security;
alter table public.shopping_items enable row level security;
alter table public.usage_log enable row level security;
alter table public.ai_calls enable row level security;

create policy "Own locations" on public.locations for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Own units" on public.units for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.locations l where l.id = location_id and l.user_id = (select auth.uid()))
  );

create policy "Own items" on public.items for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.units u where u.id = unit_id and u.user_id = (select auth.uid()))
  );

create policy "Own shopping items" on public.shopping_items for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Own usage log" on public.usage_log for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- AI calls can be read and added, never edited or deleted, so the daily limit can't be reset.
create policy "Read own AI calls" on public.ai_calls for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Add own AI calls" on public.ai_calls for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Photos for places, fridges and freezers.
-- Pictures are shrunk on the phone before upload (about 100 KB each) and kept in a private bucket.
alter table public.locations add column if not exists photo_path text;
alter table public.units add column if not exists photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- Each person can only see and change files in their own folder (photos/<their user id>/...).
create policy "Read own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Replace own photos" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
