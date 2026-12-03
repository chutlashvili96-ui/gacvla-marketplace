-- Checks for 0007_launch_mode.sql. Run as postgres; everything is rolled back.

BEGIN;

UPDATE public.platform_settings
SET payments_enabled = FALSE, enabled_listing_types = '{exchange,free}', hidden_category_slugs = '{services}';

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'other@test.local', '{"full_name":"Other"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000000ad';

-- An old paid listing created before launch mode, and an exchange listing.
INSERT INTO public.listings (id, owner_id, type, status, category_slug, title, price_gel, city_slug) VALUES
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'sell', 'active', 'electronics', 'Old paid listing', 100, 'tbilisi'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'exchange', 'active', 'books', 'Exchange listing', NULL, 'tbilisi');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

DO $$ BEGIN
  -- 1. sell listing cannot be created
  BEGIN
    INSERT INTO public.listings (owner_id, type, category_slug, title, price_gel, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'sell', 'books', 'New paid listing', 10, 'tbilisi');
    RAISE EXCEPTION 'CHECK 1 FAILED: sell listing inserted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- 2. free listing with a price is rejected
  BEGIN
    INSERT INTO public.listings (owner_id, type, category_slug, title, price_gel, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Free with price', 10, 'tbilisi');
    RAISE EXCEPTION 'CHECK 2 FAILED: priced free listing inserted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- hidden category is rejected too; a normal free listing works
  BEGIN
    INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'services', 'Free service here', 'tbilisi');
    RAISE EXCEPTION 'CHECK 2 FAILED: hidden category accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
  VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'A free book here', 'tbilisi');
  -- 3. exchange listing cannot become sell
  BEGIN
    UPDATE public.listings SET type = 'sell', price_gel = 50 WHERE id = '30000000-0000-0000-0000-000000000002';
    RAISE EXCEPTION 'CHECK 3 FAILED: exchange listing switched to sell';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- owner still sees their hidden sell listing
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = '30000000-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'CHECK 4 FAILED: owner cannot see own hidden listing';
  END IF;
END $$;

-- 4. others cannot see the hidden sell listing; 5. no orders
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.listings WHERE id = '30000000-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'CHECK 4 FAILED: hidden sell listing visible to another user';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = '30000000-0000-0000-0000-000000000002') THEN
    RAISE EXCEPTION 'CHECK 4 FAILED: exchange listing not visible';
  END IF;
  BEGIN
    PERFORM public.create_market_order('30000000-0000-0000-0000-000000000001', gen_random_uuid());
    RAISE EXCEPTION 'CHECK 5 FAILED: order created while payments are disabled';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  -- 6. non-admin cannot change settings
  BEGIN
    PERFORM public.admin_update_platform_settings(TRUE, '{sell,exchange,free}', '{}');
    RAISE EXCEPTION 'CHECK 6 FAILED: non-admin changed settings';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.listings WHERE id = '30000000-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'CHECK 4 FAILED: hidden sell listing visible to anon';
  END IF;
END $$;

-- 7. admin enables selling; then a sell listing can be created
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
SELECT public.admin_update_platform_settings(TRUE, '{sell,exchange,free,wanted}', '{}');
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
INSERT INTO public.listings (owner_id, type, category_slug, title, price_gel, city_slug)
VALUES ('00000000-0000-0000-0000-0000000000a1', 'sell', 'books', 'Now selling a book', 15, 'tbilisi');

RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0007 checks passed'; END $$;
ROLLBACK;
