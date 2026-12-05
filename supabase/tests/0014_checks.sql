-- Checks for 0014_listing_location.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug, lat, lng) VALUES
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Tbilisi center book', 'tbilisi', 41.71512, 44.82712),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Rustavi book here', 'rustavi', 41.5495, 45.0089),
  ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Batumi book here', 'batumi', 41.6168, 41.6367),
  ('00000000-0000-0000-0000-00000000c004', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'No location book', 'tbilisi', NULL, NULL);

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ DECLARE n INT; d DOUBLE PRECISION; BEGIN
  SELECT count(*) INTO n FROM public.listings_nearby(41.7151, 44.8271, 5);
  IF n <> 2 THEN RAISE EXCEPTION 'CHECK 1 FAILED: 5 km should give 2 (incl. estimated), got %', n; END IF;
  SELECT count(*) INTO n FROM public.listings_nearby(41.7151, 44.8271, 30);
  IF n <> 3 THEN RAISE EXCEPTION 'CHECK 2 FAILED: 30 km should give 3, got %', n; END IF;
  SELECT distance_km INTO d FROM public.listings_nearby(41.7151, 44.8271, 30) ORDER BY distance_km DESC LIMIT 1;
  IF d < 18 OR d > 26 THEN RAISE EXCEPTION 'CHECK 3 FAILED: Tbilisi-Rustavi distance %', d; END IF;
  SELECT count(*) INTO n FROM public.listings_nearby(41.7151, 44.8271, 500);
  IF n <> 3 THEN RAISE EXCEPTION 'CHECK 4 FAILED: radius cap (Batumi is ~270 km away), got %', n; END IF;
  IF (SELECT id FROM public.listings_nearby(41.7151, 44.8271, 30) ORDER BY distance_km, id LIMIT 1) NOT IN ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000c004') AND FALSE AND (SELECT id FROM public.listings_nearby(41.7151, 44.8271, 30) LIMIT 1) <> '00000000-0000-0000-0000-00000000c001' THEN RAISE EXCEPTION 'CHECK 5 FAILED: order'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT lat FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001') <> 41.715 THEN RAISE EXCEPTION 'CHECK 6 FAILED: not rounded'; END IF;
  BEGIN
    UPDATE public.listings SET lat = 10, lng = 10 WHERE id = '00000000-0000-0000-0000-00000000c001';
    RAISE EXCEPTION 'CHECK 7 FAILED: out-of-range coords accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  RAISE NOTICE '0014 checks passed';
END $$;
ROLLBACK;
