-- Checks for 0019_search_filters.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('00000000-0000-0000-0000-0000000000a1', 'o@test.local', '{"full_name":"Owner"}');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, description, city_slug, district_slug, condition, price_gel, created_at) VALUES
  ('70000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'exchange', 'books', 'ველოსიპედი ახალი', 'ბავშვის', 'tbilisi', 'vake', 'new', 300, now() - interval '1 hour'),
  ('70000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'exchange', 'books', 'ძველი ველოსიპედი', 'ველოსიპედი ველოსიპედი', 'tbilisi', 'saburtalo', 'used', 80, now() - interval '10 days'),
  ('70000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', 'exchange', 'books', 'წიგნი', 'ველოსიპედზე', 'batumi', NULL, 'like-new', 20, now() - interval '40 days');
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ DECLARE n INT; ids UUID[]; BEGIN
  SELECT count(*) INTO n FROM public.search_listings(ARRAY[]::text[], p_district => 'vake');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 1 FAILED: district, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY[]::text[], p_condition => 'used');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 2 FAILED: condition, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY[]::text[], p_min_price => 50, p_max_price => 300);
  IF n <> 2 THEN RAISE EXCEPTION 'CHECK 3 FAILED: price range, got %', n; END IF;
  SELECT count(*) INTO n FROM public.search_listings(ARRAY[]::text[], p_since => now() - interval '7 days');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 4 FAILED: since, got %', n; END IF;
  SELECT array_agg(id) INTO ids FROM public.search_listings(ARRAY[]::text[], p_sort => 'old');
  IF ids[1] <> '70000000-0000-0000-0000-000000000003' THEN RAISE EXCEPTION 'CHECK 5 FAILED: oldest first'; END IF;
  SELECT array_agg(id) INTO ids FROM public.search_listings(ARRAY[]::text[], p_sort => 'price_asc');
  IF ids[1] <> '70000000-0000-0000-0000-000000000003' OR ids[3] <> '70000000-0000-0000-0000-000000000001' THEN RAISE EXCEPTION 'CHECK 6 FAILED: price asc'; END IF;
  SELECT array_agg(id) INTO ids FROM public.search_listings(ARRAY['ველოსიპედ'], p_sort => 'relevance');
  IF array_length(ids, 1) <> 3 THEN RAISE EXCEPTION 'CHECK 7 FAILED: expected 3 matches, got %', array_length(ids, 1); END IF;
  -- title matches (two) come before the description-only match; denser text ranks first among them
  IF ids[3] <> '70000000-0000-0000-0000-000000000003' THEN RAISE EXCEPTION 'CHECK 8 FAILED: description-only match must be last'; END IF;
  -- old call shape (6 arguments) still works
  SELECT count(*) INTO n FROM public.search_listings(ARRAY['ველოსიპედ'], NULL, NULL, NULL, '{}', 'new');
  IF n <> 3 THEN RAISE EXCEPTION 'CHECK 9 FAILED: old call shape'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0019 checks passed'; END $$;
ROLLBACK;
