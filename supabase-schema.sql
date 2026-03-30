-- =============================================
-- SCHEDULY - Complete Supabase Schema
-- Run this in your Supabase SQL editor
-- =============================================

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- =============================================
-- TABLES
-- =============================================

-- Users table (extends Supabase auth.users)
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  email text,
  timezone text default 'America/New_York',
  booking_page_slug text unique,
  meeting_duration integer default 30, -- minutes
  created_at timestamptz default now()
);

-- API Keys table
create table public.api_keys (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  key_prefix text not null, -- first 8 chars shown in UI e.g. "sk_live_"
  website_url text,
  is_active boolean default true,
  created_at timestamptz default now(),
  last_used_at timestamptz
);

-- Availability rules (weekly recurring schedule)
create table public.availability (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6), -- 0=Sun, 6=Sat
  start_time time not null, -- e.g. '09:00'
  end_time time not null,   -- e.g. '17:00'
  is_active boolean default true,
  unique(user_id, day_of_week)
);

-- Bookings
create table public.bookings (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  api_key_id uuid references public.api_keys(id) on delete set null,
  guest_name text not null,
  guest_email text not null,
  guest_notes text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  status text default 'confirmed' check (status in ('confirmed', 'cancelled', 'completed')),
  meeting_link text, -- optional video call link
  created_at timestamptz default now()
);

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================

alter table public.profiles enable row level security;
alter table public.api_keys enable row level security;
alter table public.availability enable row level security;
alter table public.bookings enable row level security;

-- Profiles: users can only see/edit their own
create policy "profiles_self" on public.profiles
  for all using (auth.uid() = id);

-- API Keys: users manage their own keys
create policy "api_keys_owner" on public.api_keys
  for all using (auth.uid() = user_id);

-- Availability: users manage their own; public can read for booking widget
create policy "availability_owner" on public.availability
  for all using (auth.uid() = user_id);

create policy "availability_public_read" on public.availability
  for select using (is_active = true);

-- Bookings: owners see all their bookings; guests can insert via widget
create policy "bookings_owner" on public.bookings
  for all using (auth.uid() = user_id);

create policy "bookings_public_insert" on public.bookings
  for insert with check (true);

-- =============================================
-- FUNCTIONS
-- =============================================

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, email, booking_page_slug)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.email,
    lower(regexp_replace(new.raw_user_meta_data->>'full_name', '[^a-zA-Z0-9]', '-', 'g'))
      || '-' || substr(new.id::text, 1, 6)
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Get available time slots for a user on a given date
create or replace function public.get_available_slots(
  p_user_id uuid,
  p_date date,
  p_duration integer default 30
)
returns table(slot_start timestamptz, slot_end timestamptz) as $$
declare
  v_avail record;
  v_slot_start timestamptz;
  v_slot_end timestamptz;
  v_day_of_week integer;
begin
  v_day_of_week := extract(dow from p_date);

  -- Get availability for this day
  select * into v_avail
  from public.availability
  where user_id = p_user_id
    and day_of_week = v_day_of_week
    and is_active = true
  limit 1;

  if not found then
    return;
  end if;

  -- Generate slots
  v_slot_start := (p_date || ' ' || v_avail.start_time)::timestamptz;
  
  while v_slot_start + (p_duration || ' minutes')::interval <= (p_date || ' ' || v_avail.end_time)::timestamptz loop
    v_slot_end := v_slot_start + (p_duration || ' minutes')::interval;
    
    -- Check no existing booking conflicts
    if not exists (
      select 1 from public.bookings b
      where b.user_id = p_user_id
        and b.status = 'confirmed'
        and b.start_time < v_slot_end
        and b.end_time > v_slot_start
    ) then
      slot_start := v_slot_start;
      slot_end := v_slot_end;
      return next;
    end if;
    
    v_slot_start := v_slot_end;
  end loop;
end;
$$ language plpgsql security definer;

-- Validate API key and return user info (used by booking widget)
create or replace function public.validate_api_key(p_key text)
returns table(user_id uuid, meeting_duration integer, full_name text) as $$
declare
  v_key_hash text;
begin
  v_key_hash := encode(digest(p_key, 'sha256'), 'hex');
  
  return query
  select p.id, p.meeting_duration, p.full_name
  from public.api_keys k
  join public.profiles p on p.id = k.user_id
  where k.key_hash = v_key_hash
    and k.is_active = true;

  -- Update last used
  update public.api_keys
  set last_used_at = now()
  where key_hash = v_key_hash;
end;
$$ language plpgsql security definer;

-- =============================================
-- DEFAULT AVAILABILITY (Mon-Fri 9am-5pm)
-- Run after creating your account to seed defaults
-- =============================================
-- insert into public.availability (user_id, day_of_week, start_time, end_time)
-- select auth.uid(), d, '09:00', '17:00'
-- from generate_series(1,5) as d;
