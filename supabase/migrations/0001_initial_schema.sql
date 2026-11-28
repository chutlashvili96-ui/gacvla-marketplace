-- გაცვლა-გამოცვლა — initial schema (DRAFT for Phase 2, not yet applied)
-- Mirrors src/lib/types.ts. Vehicles and real estate are excluded by design:
-- there are no such categories, and category rows are admin-managed.

create extension if not exists pg_trgm;

create type listing_type as enum ('sell', 'exchange', 'free', 'wanted');
create type listing_status as enum ('draft', 'active', 'reserved', 'sold', 'expired', 'removed');
create type item_condition as enum ('new', 'like-new', 'used');
create type price_unit as enum ('item', 'hour', 'visit');

-- Geography ---------------------------------------------------------------
create table regions (
  slug text primary key,
  name_ka text not null,
  name_en text,
  name_ru text
);

create table cities (
  slug text primary key,
  region_slug text not null references regions(slug),
  name_ka text not null,
  name_en text,
  name_ru text
);

create table districts (
  slug text primary key,
  city_slug text not null references cities(slug),
  name_ka text not null,
  name_en text,
  name_ru text
);

-- Catalogue ---------------------------------------------------------------
create table categories (
  slug text primary key,
  parent_slug text references categories(slug),
  position int not null default 0,
  name_ka text not null,
  name_en text,
  name_ru text
);

-- Users -------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  phone text,
  city_slug text references cities(slug),
  district_slug text references districts(slug),
  locale text not null default 'ka' check (locale in ('ka', 'en', 'ru')),
  created_at timestamptz not null default now()
);

-- Listings ----------------------------------------------------------------
create table listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  type listing_type not null,
  status listing_status not null default 'active',
  category_slug text not null references categories(slug),
  title text not null check (char_length(title) between 5 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  price_gel integer check (price_gel is null or price_gel >= 0),
  price_unit price_unit not null default 'item',
  negotiable boolean not null default false,
  exchange_for text,
  condition item_condition,
  city_slug text not null references cities(slug),
  district_slug text references districts(slug),
  views integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days',
  constraint free_has_no_price check (type <> 'free' or price_gel is null)
);

create index listings_feed_idx on listings (status, created_at desc);
create index listings_city_idx on listings (city_slug, district_slug, created_at desc);
create index listings_category_idx on listings (category_slug, created_at desc);
create index listings_title_trgm_idx on listings using gin (title gin_trgm_ops);

create table listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  storage_path text not null,
  position int not null default 0,
  width int,
  height int
);

create table favorites (
  user_id uuid not null references profiles(id) on delete cascade,
  listing_id uuid not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- Row Level Security --------------------------------------------------------
alter table profiles enable row level security;
alter table listings enable row level security;
alter table listing_images enable row level security;
alter table favorites enable row level security;

create policy "profiles are public" on profiles for select using (true);
create policy "own profile is editable" on profiles for update using (auth.uid() = id);

create policy "active listings are public" on listings for select
  using (status = 'active' or owner_id = auth.uid());
create policy "owners insert listings" on listings for insert with check (owner_id = auth.uid());
create policy "owners update listings" on listings for update using (owner_id = auth.uid());
create policy "owners delete listings" on listings for delete using (owner_id = auth.uid());

create policy "images follow listing visibility" on listing_images for select
  using (exists (select 1 from listings l where l.id = listing_id and (l.status = 'active' or l.owner_id = auth.uid())));
create policy "owners manage images" on listing_images for all
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid()));

create policy "own favorites" on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
