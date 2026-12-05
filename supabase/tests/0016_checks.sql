-- Checks for 0016_saved_searches.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'watcher@test.local', '{"full_name":"Watcher"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'other@test.local', '{"full_name":"Other"}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ BEGIN
  INSERT INTO public.saved_searches (user_id, q, tokens, city, category) VALUES ('00000000-0000-0000-0000-0000000000b2', 'ველოსიპედი', ARRAY['ველოსიპედი'], 'tbilisi', '');
  INSERT INTO public.saved_searches (user_id, q, tokens, city, category) VALUES ('00000000-0000-0000-0000-0000000000b2', '', '{}', '', 'books');
  BEGIN
    INSERT INTO public.saved_searches (user_id, q, tokens, city, category) VALUES ('00000000-0000-0000-0000-0000000000b2', 'ველოსიპედი', ARRAY['ველოსიპედი'], 'tbilisi', '');
    RAISE EXCEPTION 'CHECK 1 FAILED: duplicate accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.saved_searches (user_id, q) VALUES ('00000000-0000-0000-0000-0000000000b2', '');
    RAISE EXCEPTION 'CHECK 2 FAILED: empty search accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.saved_searches (user_id, q, tokens) VALUES ('00000000-0000-0000-0000-0000000000c3', 'x', ARRAY['x']);
    RAISE EXCEPTION 'CHECK 3 FAILED: saved for someone else';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug) VALUES
    ('00000000-0000-0000-0000-0000000000a1', 'free', 'sports', 'ველოსიპედი ბავშვისთვის', 'tbilisi'),
    ('00000000-0000-0000-0000-0000000000a1', 'free', 'sports', 'ველოსიპედი ბათუმში', 'batumi'),
    ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'ძველი წიგნი რომანი', 'batumi');
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM public.notifications;
  IF n <> 2 THEN RAISE EXCEPTION 'CHECK 4 FAILED: expected 2 notifications (bike in Tbilisi + book), got %', n; END IF;
  UPDATE public.notifications SET read_at = now();
  BEGIN
    UPDATE public.notifications SET user_id = '00000000-0000-0000-0000-0000000000c3';
    RAISE EXCEPTION 'CHECK 5 FAILED: notification reassigned';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.notifications) THEN RAISE EXCEPTION 'CHECK 6 FAILED: owner sees notifications of others'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0016 checks passed'; END $$;
ROLLBACK;
