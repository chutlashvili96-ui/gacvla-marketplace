-- Checks for 0028_listing_numbers.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000028a1', 'o28@test.local', '{"full_name":"Owner 28"}'),
  ('00000000-0000-0000-0000-0000000028ad', 'a28@test.local', '{"full_name":"Admin 28"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000028ad';

-- A user inserting through the normal path gets consecutive numbers and cannot choose or change one.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028a1","role":"authenticated"}', true);
INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug) VALUES
  ('00000000-0000-0000-0000-0000000028a1', 'free', 'books', 'Zzq28 first', 'tbilisi'),
  ('00000000-0000-0000-0000-0000000028a1', 'exchange', 'books', 'Zzq28 second', 'batumi');
DO $$
DECLARE a BIGINT; b BIGINT;
BEGIN
  SELECT listing_no INTO a FROM public.listings WHERE title = 'Zzq28 first';
  SELECT listing_no INTO b FROM public.listings WHERE title = 'Zzq28 second';
  IF a < 1001 OR b <> a + 1 THEN RAISE EXCEPTION 'CHECK 1 FAILED: numbers %, %', a, b; END IF;
  BEGIN
    UPDATE public.listings SET listing_no = 1 WHERE title = 'Zzq28 first';
    RAISE EXCEPTION 'CHECK 2 FAILED: number was changed';
  EXCEPTION WHEN insufficient_privilege OR generated_always THEN NULL;
  END;
  BEGIN
    PERFORM public.admin_list_listings();
    RAISE EXCEPTION 'CHECK 3 FAILED: non-admin read the register';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000028ad","role":"authenticated"}', true);
DO $$
DECLARE r RECORD; n BIGINT;
BEGIN
  SELECT * INTO r FROM public.admin_list_listings('{"q":"zzq28","city":"batumi"}');
  IF r.title <> 'Zzq28 second' OR r.owner_email <> 'o28@test.local' OR r.total_count <> 1 THEN RAISE EXCEPTION 'CHECK 4 FAILED: %', r; END IF;
  SELECT * INTO r FROM public.admin_list_listings(jsonb_build_object('number', r.listing_no));
  IF r.title <> 'Zzq28 second' THEN RAISE EXCEPTION 'CHECK 5 FAILED: search by number'; END IF;
  SELECT count(*) INTO n FROM public.admin_list_listings('{"owner":"O28@TEST","type":"free","photos":"no"}');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 6 FAILED: got %', n; END IF;
  SELECT * INTO r FROM public.admin_list_listings('{"owner_id":"00000000-0000-0000-0000-0000000028a1"}', 1, 1);
  IF r.title <> 'Zzq28 first' OR r.total_count <> 2 THEN RAISE EXCEPTION 'CHECK 7 FAILED: paging %', r; END IF;
  SELECT count(*) INTO n FROM public.admin_list_listings(jsonb_build_object(
    'q', 'zzq28', 'from', (now() AT TIME ZONE 'Asia/Tbilisi')::date, 'to', (now() AT TIME ZONE 'Asia/Tbilisi')::date));
  IF n <> 2 THEN RAISE EXCEPTION 'CHECK 8 FAILED: date range %', n; END IF;
  SELECT count(*) INTO n FROM public.admin_list_listings('{"q":"zzq28","min_price":"1","flag":"owner_suspended"}');
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 9 FAILED: got %', n; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0028 checks passed'; END $$;
ROLLBACK;
