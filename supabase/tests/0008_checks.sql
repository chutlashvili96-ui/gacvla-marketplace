-- Checks for 0008_core_features.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'other@test.local', '{"full_name":"Other"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000000ad';
UPDATE public.profiles SET is_suspended = TRUE WHERE id = '00000000-0000-0000-0000-0000000000b2';
INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'A free book here', 'tbilisi');

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ DECLARE n INT; BEGIN
  INSERT INTO public.contact_messages (name, email, message) VALUES ('Test', 'a@b.ge', 'Hello, this is a test');
  BEGIN
    INSERT INTO public.contact_messages (name, email, message) VALUES ('Test', 'a@b.ge', 'short');
    RAISE EXCEPTION 'CHECK 1 FAILED: short message accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    PERFORM count(*) FROM public.contact_messages;
    RAISE EXCEPTION 'CHECK 2 FAILED: anon can read contact messages';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  SELECT count(*) INTO n FROM public.get_public_profile('00000000-0000-0000-0000-0000000000a1');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 3 FAILED: public profile missing'; END IF;
  SELECT count(*) INTO n FROM public.get_public_profile('00000000-0000-0000-0000-0000000000b2');
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 4 FAILED: suspended profile visible'; END IF;
  SELECT active_listings INTO n FROM public.get_public_profile('00000000-0000-0000-0000-0000000000a1');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 5 FAILED: listing count %', n; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.contact_messages) THEN RAISE EXCEPTION 'CHECK 6 FAILED: user reads contact messages'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages) THEN RAISE EXCEPTION 'CHECK 7 FAILED: admin cannot read contact messages'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0008 checks passed'; END $$;
ROLLBACK;
