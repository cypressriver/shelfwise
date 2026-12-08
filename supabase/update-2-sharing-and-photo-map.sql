-- ShelfWise update 2: sharing places with other people, pantries, and pinning storage on a kitchen photo.
-- Run this once in Supabase > SQL Editor > New query, after schema.sql. Safe to run again.

-- 1. Pantries, and a place to pin each fridge, freezer or pantry on the location photo (0 to 100 percent).
alter table public.units drop constraint if exists units_kind_check;
alter table public.units add constraint units_kind_check check (kind in ('fridge', 'freezer', 'pantry'));
alter table public.units add column if not exists pos_x numeric check (pos_x between 0 and 100);
alter table public.units add column if not exists pos_y numeric check (pos_y between 0 and 100);

alter table public.items drop constraint if exists items_category_check;
alter table public.items add constraint items_category_check
  check (category in ('meat', 'seafood', 'produce', 'dairy', 'prepared', 'frozen', 'drinks', 'pantry', 'other'));

-- 2. Usernames, so a place can be shared with someone by their username.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique
);
alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
drop policy if exists "See own profile" on public.profiles;
create policy "See own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already exist get a profile too.
insert into public.profiles (id, username)
select id, lower(coalesce(raw_user_meta_data ->> 'username', split_part(email, '@', 1))) from auth.users
on conflict do nothing;

-- 3. Who a place is shared with.
create table if not exists public.location_members (
  location_id uuid not null references public.locations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  added_at timestamptz not null default now(),
  primary key (location_id, user_id)
);
alter table public.location_members enable row level security;
grant select, delete on public.location_members to authenticated;

-- Access checks used by the privacy rules below.
create or replace function public.owns_location(loc uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.locations where id = loc and user_id = (select auth.uid()));
$$;
create or replace function public.can_access_location(loc uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.locations where id = loc and user_id = (select auth.uid()))
      or exists (select 1 from public.location_members where location_id = loc and user_id = (select auth.uid()));
$$;
create or replace function public.can_access_unit(unit uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.units u where u.id = unit and public.can_access_location(u.location_id));
$$;

drop policy if exists "See memberships" on public.location_members;
create policy "See memberships" on public.location_members for select to authenticated
  using (user_id = (select auth.uid()) or public.owns_location(location_id));
drop policy if exists "Remove or leave" on public.location_members;
create policy "Remove or leave" on public.location_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.owns_location(location_id));

-- The owner adds someone by username.
create or replace function public.share_location(loc uuid, member_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  clean text := lower(trim(member_username));
begin
  if not exists (select 1 from public.locations where id = loc and user_id = auth.uid()) then
    raise exception 'Only the owner of this place can add people.';
  end if;
  select id into target from public.profiles where username = clean;
  if target is null then
    raise exception 'No one uses the username "%". Ask them to create an account first.', clean;
  end if;
  if target = auth.uid() then
    raise exception 'That''s your own username.';
  end if;
  insert into public.location_members (location_id, user_id) values (loc, target) on conflict do nothing;
  return clean;
end $$;

-- Everyone with access to a place, owner first.
create or replace function public.location_people(loc uuid)
returns table (user_id uuid, username text, is_owner boolean)
language sql security definer stable set search_path = '' as $$
  select l.user_id, p.username, true
    from public.locations l left join public.profiles p on p.id = l.user_id
   where l.id = loc and public.can_access_location(loc)
  union all
  select m.user_id, p.username, false
    from public.location_members m left join public.profiles p on p.id = m.user_id
   where m.location_id = loc and public.can_access_location(loc);
$$;

revoke execute on function public.share_location(uuid, text) from anon;
revoke execute on function public.location_people(uuid) from anon;
grant execute on function public.share_location(uuid, text) to authenticated;
grant execute on function public.location_people(uuid) to authenticated;

-- 4. New privacy rules: you can use a place if you own it or it's shared with you.
--    Only the owner can rename, re-photo or delete the place itself.
drop policy if exists "Own locations" on public.locations;
drop policy if exists "See own and shared locations" on public.locations;
drop policy if exists "Add own locations" on public.locations;
drop policy if exists "Owner edits location" on public.locations;
drop policy if exists "Owner deletes location" on public.locations;
create policy "See own and shared locations" on public.locations for select to authenticated
  using (user_id = (select auth.uid()) or public.can_access_location(id));
create policy "Add own locations" on public.locations for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Owner edits location" on public.locations for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Owner deletes location" on public.locations for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Own units" on public.units;
drop policy if exists "Units in my places" on public.units;
create policy "Units in my places" on public.units for all to authenticated
  using (public.can_access_location(location_id))
  with check (public.can_access_location(location_id));

drop policy if exists "Own items" on public.items;
drop policy if exists "Items in my places" on public.items;
create policy "Items in my places" on public.items for all to authenticated
  using (public.can_access_unit(unit_id))
  with check (public.can_access_unit(unit_id));

-- 5. People in a shared place can see its photos.
drop policy if exists "Read shared photos" on storage.objects;
create policy "Read shared photos" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      exists (select 1 from public.locations l where l.photo_path = storage.objects.name and public.can_access_location(l.id))
      or exists (select 1 from public.units u where u.photo_path = storage.objects.name and public.can_access_location(u.location_id))
    )
  );
