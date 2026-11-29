-- გაცვლა-გამოცვლა — core marketplace tables and initial catalogue seed.
-- Requires 0001_profiles_and_auth.sql. Mirrors lib/types.ts. Vehicles and real estate are excluded by design:
-- there are no such categories, and category rows are admin-managed.

create extension if not exists pg_trgm;

do $$ begin create type listing_type as enum ('sell', 'exchange', 'free', 'wanted'); exception when duplicate_object then null; end; $$;
do $$ begin create type listing_status as enum ('draft', 'active', 'reserved', 'sold', 'expired', 'removed'); exception when duplicate_object then null; end; $$;
do $$ begin create type item_condition as enum ('new', 'like-new', 'used'); exception when duplicate_object then null; end; $$;
do $$ begin create type price_unit as enum ('item', 'hour', 'visit'); exception when duplicate_object then null; end; $$;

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

-- Initial geography (the launch catalogue can be expanded without code changes).
insert into regions (slug, name_ka) values
  ('tbilisi', 'თბილისი'), ('adjara', 'აჭარა'), ('imereti', 'იმერეთი'),
  ('kakheti', 'კახეთი'), ('kvemo-kartli', 'ქვემო ქართლი'),
  ('shida-kartli', 'შიდა ქართლი'), ('samegrelo', 'სამეგრელო-ზემო სვანეთი'),
  ('samtskhe-javakheti', 'სამცხე-ჯავახეთი'), ('mtskheta-mtianeti', 'მცხეთა-მთიანეთი'),
  ('guria', 'გურია'), ('racha', 'რაჭა-ლეჩხუმი და ქვემო სვანეთი')
on conflict (slug) do nothing;

insert into cities (slug, region_slug, name_ka) values
  ('tbilisi', 'tbilisi', 'თბილისი'), ('batumi', 'adjara', 'ბათუმი'),
  ('kutaisi', 'imereti', 'ქუთაისი'), ('rustavi', 'kvemo-kartli', 'რუსთავი'),
  ('zugdidi', 'samegrelo', 'ზუგდიდი'), ('gori', 'shida-kartli', 'გორი'),
  ('poti', 'samegrelo', 'ფოთი'), ('telavi', 'kakheti', 'თელავი'),
  ('akhaltsikhe', 'samtskhe-javakheti', 'ახალციხე'), ('mtskheta', 'mtskheta-mtianeti', 'მცხეთა'),
  ('ozurgeti', 'guria', 'ოზურგეთი'), ('ambrolauri', 'racha', 'ამბროლაური')
on conflict (slug) do nothing;

insert into districts (slug, city_slug, name_ka) values
  ('vake', 'tbilisi', 'ვაკე'), ('saburtalo', 'tbilisi', 'საბურთალო'),
  ('mtatsminda', 'tbilisi', 'მთაწმინდა'), ('didube', 'tbilisi', 'დიდუბე'),
  ('chughureti', 'tbilisi', 'ჩუღურეთი'), ('nadzaladevi', 'tbilisi', 'ნაძალადევი'),
  ('gldani', 'tbilisi', 'გლდანი'), ('isani', 'tbilisi', 'ისანი'),
  ('samgori', 'tbilisi', 'სამგორი'), ('krtsanisi', 'tbilisi', 'კრწანისი')
on conflict (slug) do nothing;

-- Catalogue ---------------------------------------------------------------
create table categories (
  slug text primary key,
  parent_slug text references categories(slug),
  position int not null default 0,
  name_ka text not null,
  name_en text,
  name_ru text
);

insert into categories (slug, position, name_ka) values
  ('electronics', 1, 'ელექტრონიკა'), ('phones', 2, 'ტელეფონები'),
  ('computers', 3, 'კომპიუტერები'), ('furniture', 4, 'ავეჯი'),
  ('home-garden', 5, 'სახლი და ბაღი'), ('clothing', 6, 'ტანსაცმელი'),
  ('shoes', 7, 'ფეხსაცმელი'), ('sports', 8, 'სპორტი'),
  ('gaming', 9, 'გეიმინგი'), ('baby-kids', 10, 'ბავშვები'),
  ('pets', 11, 'ცხოველები'), ('tools', 12, 'ხელსაწყოები'),
  ('books', 13, 'წიგნები'), ('music', 14, 'მუსიკა'),
  ('services', 15, 'მომსახურება'), ('free', 16, 'უფასო ნივთები'),
  ('other', 17, 'სხვა')
on conflict (slug) do nothing;

-- Listings ----------------------------------------------------------------
create table listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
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

create index if not exists listings_feed_idx on listings (status, created_at desc);
create index if not exists listings_city_idx on listings (city_slug, district_slug, created_at desc);
create index if not exists listings_category_idx on listings (category_slug, created_at desc);
create index if not exists listings_title_trgm_idx on listings using gin (title gin_trgm_ops);

create table listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  storage_path text not null,
  position int not null default 0,
  width int,
  height int
);

create table favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

alter table regions enable row level security;
alter table cities enable row level security;
alter table districts enable row level security;
alter table categories enable row level security;
drop policy if exists "Geography is public" on regions;
create policy "Geography is public" on regions for select using (true);
drop policy if exists "Cities are public" on cities;
create policy "Cities are public" on cities for select using (true);
drop policy if exists "Districts are public" on districts;
create policy "Districts are public" on districts for select using (true);
drop policy if exists "Categories are public" on categories;
create policy "Categories are public" on categories for select using (true);
grant select on regions, cities, districts, categories to anon, authenticated;

-- Row Level Security --------------------------------------------------------
alter table listings enable row level security;
alter table listing_images enable row level security;
alter table favorites enable row level security;

drop policy if exists "active listings are public" on listings;
create policy "active listings are public" on listings for select
  using (status = 'active' or owner_id = auth.uid());
drop policy if exists "owners insert listings" on listings;
create policy "owners insert listings" on listings for insert with check (owner_id = auth.uid());
drop policy if exists "owners update listings" on listings;
create policy "owners update listings" on listings for update using (owner_id = auth.uid());
drop policy if exists "owners delete listings" on listings;
create policy "owners delete listings" on listings for delete using (owner_id = auth.uid());

drop policy if exists "images follow listing visibility" on listing_images;
create policy "images follow listing visibility" on listing_images for select
  using (exists (select 1 from listings l where l.id = listing_id and (l.status = 'active' or l.owner_id = auth.uid())));
drop policy if exists "owners manage images" on listing_images;
create policy "owners manage images" on listing_images for all
  using (exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid()));

drop policy if exists "own favorites" on favorites;
create policy "own favorites" on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on listings, listing_images to anon;
grant select, insert, update, delete on listings, listing_images, favorites to authenticated;
