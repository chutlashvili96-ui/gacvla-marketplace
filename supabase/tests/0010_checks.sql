-- Checks for 0010_search.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('00000000-0000-0000-0000-0000000000a1', 'o@test.local', '{"full_name":"Owner"}');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, description, city_slug, exchange_for) VALUES
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'საბავშვო ეტლი', 'კარგ მდგომარეობაში', 'tbilisi', NULL),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'exchange', 'books', 'წიგნები', 'მაქვს ეტლიც', 'tbilisi', 'სათამაშოებში'),
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', '100% ბამბა', 'a_b', 'tbilisi', NULL);
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ DECLARE n INT; first_id UUID; BEGIN
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['ეტლ']);
  IF n <> 2 THEN RAISE EXCEPTION 'CHECK 1 FAILED: stem should find 2, got %', n; END IF;
  SELECT id INTO first_id FROM public.search_listings(ARRAY['ეტლ'], p_sort => 'relevance') LIMIT 1;
  IF first_id <> '60000000-0000-0000-0000-000000000001' THEN RAISE EXCEPTION 'CHECK 2 FAILED: title match should rank first'; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['ეტლ','წიგნ']);
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 3 FAILED: words may match in different fields, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['ეტლ','არარსებული']);
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 3b FAILED: every word must match, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['სათამაშო']);
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 4 FAILED: exchange_for should be searched, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['%']);
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 5 FAILED: percent must be literal, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['a_b']);
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 6 FAILED: underscore must be literal, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY[]::text[], p_types => ARRAY['exchange']::public.listing_type[]);
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 7 FAILED: type filter, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY[]::text[], p_hidden_categories => ARRAY['books']);
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 8 FAILED: hidden category, got %', n; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0010 checks passed'; END $$;
ROLLBACK;
