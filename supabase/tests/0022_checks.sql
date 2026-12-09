-- Checks for 0022_ai_quota.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000b1', 'u1@test.local', '{"full_name":"User One"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'u2@test.local', '{"full_name":"User Two"}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
DO $$ DECLARE r TEXT; i INT; BEGIN
  FOR i IN 1..15 LOOP
    r := public.ai_take_quota('listing_draft');
    IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 1 FAILED: request % returned %', i, r; END IF;
  END LOOP;
  r := public.ai_take_quota('listing_draft');
  IF r <> 'user_limit' THEN RAISE EXCEPTION 'CHECK 2 FAILED: 16th request returned %', r; END IF;
  PERFORM public.ai_refund_quota('listing_draft');
  r := public.ai_take_quota('listing_draft');
  IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 3 FAILED: refund did not free one request, got %', r; END IF;
  r := public.ai_take_quota('moderation');
  IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 4 FAILED: kinds must be counted separately, got %', r; END IF;
  BEGIN PERFORM public.ai_take_quota('nonsense'); RAISE EXCEPTION 'CHECK 5 FAILED: unknown kind accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  BEGIN PERFORM 1 FROM public.ai_usage; RAISE EXCEPTION 'CHECK 6 FAILED: ai_usage readable by users';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
-- Shared daily cap: another user already used it all up.
INSERT INTO public.ai_usage (user_id, day, kind, count)
  VALUES ('00000000-0000-0000-0000-0000000000b2', (now() AT TIME ZONE 'Asia/Tbilisi')::date, 'moderation', 600);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
DO $$ DECLARE r TEXT; BEGIN
  r := public.ai_take_quota('moderation');
  IF r <> 'global_limit' THEN RAISE EXCEPTION 'CHECK 7 FAILED: shared cap not enforced, got %', r; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ BEGIN
  BEGIN PERFORM public.ai_take_quota('listing_draft'); RAISE EXCEPTION 'CHECK 8 FAILED: anon can use AI quota';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0022 checks passed'; END $$;
ROLLBACK;
