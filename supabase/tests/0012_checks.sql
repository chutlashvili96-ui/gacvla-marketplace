-- Checks for 0012_contact_options.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'other@test.local', '{"full_name":"Other"}');
UPDATE public.profiles SET phone = '+995555123456', whatsapp_enabled = TRUE, telegram_enabled = TRUE WHERE id = '00000000-0000-0000-0000-0000000000a1';
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug)
VALUES ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'A free book here', 'tbilisi');

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ BEGIN
  BEGIN
    PERFORM * FROM public.get_listing_contact('00000000-0000-0000-0000-00000000c001');
    RAISE EXCEPTION 'CHECK 1 FAILED: anon can call';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ DECLARE r RECORD; BEGIN
  SELECT * INTO r FROM public.get_listing_contact('00000000-0000-0000-0000-00000000c001');
  IF r.whatsapp_phone IS DISTINCT FROM '+995555123456' OR r.telegram_phone IS DISTINCT FROM '+995555123456' THEN RAISE EXCEPTION 'CHECK 2 FAILED'; END IF;
  -- phone column itself is not readable by other users
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = '00000000-0000-0000-0000-0000000000a1' AND phone IS NOT NULL) THEN RAISE EXCEPTION 'CHECK 3 FAILED: phone readable'; END IF;
  INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1');
  IF EXISTS (SELECT 1 FROM public.get_listing_contact('00000000-0000-0000-0000-00000000c001')) THEN RAISE EXCEPTION 'CHECK 4 FAILED: contact shown despite block'; END IF;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.get_listing_contact('00000000-0000-0000-0000-00000000c001')) THEN RAISE EXCEPTION 'CHECK 5 FAILED: owner gets own contact'; END IF;
  BEGIN
    UPDATE public.profiles SET telegram_username = 'bad name' WHERE id = '00000000-0000-0000-0000-0000000000a1';
    RAISE EXCEPTION 'CHECK 6 FAILED: bad username accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE public.profiles SET telegram_username = 'giorgi_ge' WHERE id = '00000000-0000-0000-0000-0000000000a1';
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0012 checks passed'; END $$;
ROLLBACK;
