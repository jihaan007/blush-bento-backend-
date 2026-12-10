-- BLUSH Unisex Salon & Bento Brew Café — Supabase PostgreSQL Schema & RLS
-- Run this once in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New Query).

-- 1. Staff / Admin user profiles (linked to Supabase Auth users)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  username text unique not null,
  email text not null default '',
  auth_email text not null default '',
  phone text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff', 'customer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- 2. Salon appointments & Café reservations
create table if not exists public.bookings (
  id text primary key,
  user_id text,
  area text not null check (area in ('salon', 'cafe')),
  name text not null,
  phone text not null,
  email text not null default '',
  date text not null default '',
  time text not null default '',
  service text,
  guests integer,
  occasion text,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  invoice_number text,
  amount integer not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),
  payment_method text not null default '',
  paid_at timestamptz,
  reminder_sent boolean not null default false,
  feedback_request_sent boolean not null default false,
  source text not null default 'website',
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists idx_bookings_area_date on public.bookings(area, date);
create index if not exists idx_bookings_user_id on public.bookings(user_id);
create index if not exists idx_bookings_email on public.bookings(email);
create index if not exists idx_bookings_phone on public.bookings(phone);

-- 3. Waitlist
create table if not exists public.waitlist (
  id text primary key,
  area text not null check (area in ('salon', 'cafe')),
  name text not null,
  email text not null default '',
  phone text not null default '',
  date text not null default '',
  time text not null default '',
  guests integer,
  note text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'notified', 'converted', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists idx_waitlist_area on public.waitlist(area);

-- 4. Blackout dates
create table if not exists public.blackouts (
  id text primary key,
  area text not null check (area in ('salon', 'cafe', 'all')),
  date text not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists idx_blackouts_date on public.blackouts(date);

-- 5. Contact messages
create table if not exists public.messages (
  id text primary key,
  area text not null check (area in ('salon', 'cafe')),
  name text not null,
  email text not null,
  phone text not null default '',
  subject text not null default 'General Enquiry',
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'replied')),
  reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists idx_messages_area on public.messages(area);

-- 6. Customer feedback
create table if not exists public.feedback (
  id text primary key,
  area text not null check (area in ('salon', 'cafe')),
  booking_id text,
  name text not null,
  email text not null default '',
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists idx_feedback_area on public.feedback(area);

-- 7. Salon overview "From ₹" services
create table if not exists public.services (
  id text primary key,
  name text not null,
  price integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- 8. Salon & Café itemized menus
create table if not exists public.menu (
  id text primary key,
  area text not null check (area in ('salon', 'cafe')),
  name text not null,
  cat text not null,
  sub text not null default '',
  price integer not null default 0,
  description text not null default '',
  "on" boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists idx_menu_area on public.menu(area);

-- 9. Newsletter subscribers
create table if not exists public.subs (
  id text primary key,
  email text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- 10. Metadata / versioning (menu versions, last reminder date)
create table if not exists public.meta (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

-- Row Level Security (RLS)
-- The Express backend uses SUPABASE_SERVICE_ROLE_KEY (server-side only, never exposed to browser).
-- Enabling RLS blocks unauthorized direct anonymous access via PostgREST while keeping public catalog readable.
alter table public.users enable row level security;
alter table public.bookings enable row level security;
alter table public.waitlist enable row level security;
alter table public.blackouts enable row level security;
alter table public.messages enable row level security;
alter table public.feedback enable row level security;
alter table public.services enable row level security;
alter table public.menu enable row level security;
alter table public.subs enable row level security;
alter table public.meta enable row level security;

drop policy if exists "Public can read services" on public.services;
create policy "Public can read services" on public.services for select using (true);

drop policy if exists "Public can read available menu items" on public.menu;
create policy "Public can read available menu items" on public.menu for select using ("on" = true);

drop policy if exists "Public can read blackouts" on public.blackouts;
create policy "Public can read blackouts" on public.blackouts for select using (true);
