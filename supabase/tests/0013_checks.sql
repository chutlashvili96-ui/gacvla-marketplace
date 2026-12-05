-- Checks for 0013_ratings_stats.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'giver@test.local', '{"full_name":"Giver One"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'taker@test.local', '{"full_name":"Taker Two"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'third@test.local', '{"full_name":"Third"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000000ad';
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug, status)
VALUES ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'A free book here', 'tbilisi', 'sold');
INSERT INTO public.conversations (id, listing_id, buyer_id, seller_id)
VALUES ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1');
INSERT INTO public.deals (id, conversation_id, listing_id, giver_id, taker_id, status)
VALUES ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2', 'completed');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ BEGIN
  PERFORM public.rate_deal('00000000-0000-0000-0000-00000000e001', 5, 'great');
  BEGIN
    PERFORM public.rate_deal('00000000-0000-0000-0000-00000000e001', 1, 'again');
    RAISE EXCEPTION 'CHECK 1 FAILED: double rating';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'already_rated' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.rate_deal('00000000-0000-0000-0000-00000000e001', 6, NULL);
    RAISE EXCEPTION 'CHECK 2 FAILED: 6 stars accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN
    PERFORM public.rate_deal('00000000-0000-0000-0000-00000000e001', 5, NULL);
    RAISE EXCEPTION 'CHECK 3 FAILED: outsider rated';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  IF EXISTS (SELECT 1 FROM public.ratings) THEN RAISE EXCEPTION 'CHECK 4 FAILED: outsider reads ratings'; END IF;
  BEGIN
    PERFORM * FROM public.admin_stats();
    RAISE EXCEPTION 'CHECK 5 FAILED: non-admin stats';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ DECLARE r RECORD; n INT; BEGIN
  SELECT * INTO r FROM public.get_public_profile('00000000-0000-0000-0000-0000000000a1');
  IF r.rating_count <> 1 OR r.rating_avg <> 5.0 THEN RAISE EXCEPTION 'CHECK 6 FAILED: % %', r.rating_count, r.rating_avg; END IF;
  SELECT count(*) INTO n FROM public.get_public_reviews('00000000-0000-0000-0000-0000000000a1');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 7 FAILED'; END IF;
  IF (SELECT rater_name FROM public.get_public_reviews('00000000-0000-0000-0000-0000000000a1')) <> 'Taker' THEN RAISE EXCEPTION 'CHECK 8 FAILED: name'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
DO $$ DECLARE r RECORD; BEGIN
  SELECT * INTO r FROM public.admin_stats();
  IF r.deals_completed <> 1 OR r.ratings_total <> 1 OR r.users_total < 4 THEN RAISE EXCEPTION 'CHECK 9 FAILED'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0013 checks passed'; END $$;
ROLLBACK;
