-- Checks for 0020_view_dedupe.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('00000000-0000-0000-0000-0000000000a1', 'o@test.local', '{"full_name":"Owner"}');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug) VALUES
  ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'წიგნები ბავშვებისთვის', 'tbilisi');
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ DECLARE v INT; BEGIN
  PERFORM public.increment_listing_view('80000000-0000-0000-0000-000000000001', 'visitor-hash-1');
  PERFORM public.increment_listing_view('80000000-0000-0000-0000-000000000001', 'visitor-hash-1');
  PERFORM public.increment_listing_view('80000000-0000-0000-0000-000000000001', 'visitor-hash-1');
  SELECT views INTO v FROM public.listings WHERE id = '80000000-0000-0000-0000-000000000001';
  IF v <> 1 THEN RAISE EXCEPTION 'CHECK 1 FAILED: same visitor counted % times', v; END IF;
  PERFORM public.increment_listing_view('80000000-0000-0000-0000-000000000001', 'visitor-hash-2');
  SELECT views INTO v FROM public.listings WHERE id = '80000000-0000-0000-0000-000000000001';
  IF v <> 2 THEN RAISE EXCEPTION 'CHECK 2 FAILED: second visitor not counted, got %', v; END IF;
  PERFORM public.increment_listing_view('80000000-0000-0000-0000-000000000001');
  PERFORM public.increment_listing_view('80000000-0000-0000-0000-000000000001', 'x');
  SELECT views INTO v FROM public.listings WHERE id = '80000000-0000-0000-0000-000000000001';
  IF v <> 2 THEN RAISE EXCEPTION 'CHECK 3 FAILED: anonymous without key must not count, got %', v; END IF;
  BEGIN
    PERFORM 1 FROM public.listing_view_log;
    RAISE EXCEPTION 'CHECK 4 FAILED: log readable by anon';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0020 checks passed'; END $$;
ROLLBACK;
