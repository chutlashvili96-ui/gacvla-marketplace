-- Checks for 0027_hide_suspended_listings.sql. Run as postgres; rolled back.
BEGIN;
UPDATE public.platform_settings SET enabled_listing_types = '{exchange,free}', hidden_category_slugs = '{services}';
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000027a1', 'o27@test.local', '{"full_name":"Owner 27"}'),
  ('00000000-0000-0000-0000-0000000027ad', 'a27@test.local', '{"full_name":"Admin 27"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000027ad';
INSERT INTO public.listings (id, owner_id, type, status, category_slug, title, city_slug, lat, lng) VALUES
  ('27000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000027a1', 'free', 'active', 'books', 'Zzqsuspend book', 'tbilisi', 41.72, 44.78);
INSERT INTO public.listing_images (listing_id, storage_path) VALUES
  ('27000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001/a.jpg');

-- Visitor: sees the listing, its photo, and finds it, until the owner is suspended; sees it again after restore.
CREATE FUNCTION pg_temp.visible() RETURNS INT LANGUAGE sql AS $$
  SELECT (SELECT count(*) FROM public.listings WHERE id = '27000000-0000-0000-0000-000000000001')::int
       + (SELECT count(*) FROM public.listing_images WHERE listing_id = '27000000-0000-0000-0000-000000000001')::int
       + (SELECT count(*) FROM public.search_listings(ARRAY['zzqsuspend']))::int
       + (SELECT count(*) FROM public.listings_nearby(41.72, 44.78, 5) n WHERE n.id = '27000000-0000-0000-0000-000000000001')::int
$$;
GRANT EXECUTE ON FUNCTION pg_temp.visible() TO anon, authenticated;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ BEGIN IF pg_temp.visible() <> 4 THEN RAISE EXCEPTION 'CHECK 1 FAILED: got %', pg_temp.visible(); END IF; END $$;
RESET ROLE;
UPDATE public.profiles SET is_suspended = true WHERE id = '00000000-0000-0000-0000-0000000027a1';
SET LOCAL ROLE anon;
DO $$ BEGIN IF pg_temp.visible() <> 0 THEN RAISE EXCEPTION 'CHECK 2 FAILED: suspended listing still visible (%)', pg_temp.visible(); END IF; END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000027ad","role":"authenticated"}', true);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = '27000000-0000-0000-0000-000000000001') THEN RAISE EXCEPTION 'CHECK 3 FAILED: admin lost access'; END IF; END $$;
RESET ROLE;
UPDATE public.profiles SET is_suspended = false WHERE id = '00000000-0000-0000-0000-0000000027a1';
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ BEGIN IF pg_temp.visible() <> 4 THEN RAISE EXCEPTION 'CHECK 4 FAILED: not restored (%)', pg_temp.visible(); END IF; END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0027 checks passed'; END $$;
ROLLBACK;
