-- Checks for 0015_place_centers.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug, district_slug) VALUES
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Vake book here', 'tbilisi', 'vake'),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Batumi book here', 'batumi', NULL);
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug, lat, lng) VALUES
  ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Pinned book here', 'tbilisi', 41.7300, 44.7900);
DO $$ DECLARE r RECORD; BEGIN
  SELECT * INTO r FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001';
  IF NOT r.coords_estimated OR r.lat <> 41.7087 THEN RAISE EXCEPTION 'CHECK 1 FAILED: district centre %', r.lat; END IF;
  SELECT * INTO r FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c002';
  IF NOT r.coords_estimated OR r.lat <> 41.6168 THEN RAISE EXCEPTION 'CHECK 2 FAILED: city centre'; END IF;
  SELECT * INTO r FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c003';
  IF r.coords_estimated OR r.lat <> 41.73 THEN RAISE EXCEPTION 'CHECK 3 FAILED: pin overwritten'; END IF;
  -- changing the district of an estimated listing moves the estimate
  UPDATE public.listings SET district_slug = 'gldani' WHERE id = '00000000-0000-0000-0000-00000000c001';
  IF (SELECT lat FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001') <> 41.797 THEN RAISE EXCEPTION 'CHECK 4 FAILED: estimate not refreshed'; END IF;
  -- owner sets a pin: no longer an estimate
  UPDATE public.listings SET lat = 41.71, lng = 44.80 WHERE id = '00000000-0000-0000-0000-00000000c001';
  IF (SELECT coords_estimated FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001') THEN RAISE EXCEPTION 'CHECK 5 FAILED: flag stays'; END IF;
  -- changing the district of a pinned listing keeps the pin
  UPDATE public.listings SET district_slug = 'isani' WHERE id = '00000000-0000-0000-0000-00000000c001';
  IF (SELECT lat FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001') <> 41.71 THEN RAISE EXCEPTION 'CHECK 6 FAILED: pin moved'; END IF;
  RAISE NOTICE '0015 checks passed';
END $$;
ROLLBACK;
