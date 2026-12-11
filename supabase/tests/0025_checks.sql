-- Checks for 0025_ai_quota_server_only.sql and 0026_privilege_hardening.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local', '{"full_name":"C One"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local', '{"full_name":"C Two"}');
UPDATE public.profiles SET is_suspended = true WHERE id = '00000000-0000-0000-0000-0000000000c2';

SET LOCAL ROLE service_role;
DO $$ DECLARE r TEXT; i INT; BEGIN
  FOR i IN 1..15 LOOP
    r := public.ai_take_quota_for('00000000-0000-0000-0000-0000000000c1', 'listing_draft');
    IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 1 FAILED: request % returned %', i, r; END IF;
  END LOOP;
  r := public.ai_take_quota_for('00000000-0000-0000-0000-0000000000c1', 'listing_draft');
  IF r <> 'user_limit' THEN RAISE EXCEPTION 'CHECK 2 FAILED: got %', r; END IF;
  PERFORM public.ai_refund_quota_for('00000000-0000-0000-0000-0000000000c1', 'listing_draft');
  r := public.ai_take_quota_for('00000000-0000-0000-0000-0000000000c1', 'listing_draft');
  IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 3 FAILED: refund did not free a try, got %', r; END IF;
  BEGIN PERFORM public.ai_take_quota_for('00000000-0000-0000-0000-0000000000c2', 'moderation'); RAISE EXCEPTION 'CHECK 4 FAILED: suspended user got quota';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.ai_take_quota_for('00000000-0000-0000-0000-0000000000c1', 'nonsense'); RAISE EXCEPTION 'CHECK 5 FAILED: unknown kind accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  r := public.ai_chat_take_quota('abcdefabcdefabcdefabcdefabcdefabcdefabcd');
  IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 6 FAILED: chat quota via service_role got %', r; END IF;
END $$;
RESET ROLE;

-- 0026 has already been applied by db-check.sh at this point.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN PERFORM public.ai_take_quota('listing_draft'); RAISE EXCEPTION 'CHECK 7 FAILED: authenticated can call ai_take_quota';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.ai_refund_quota('listing_draft'); RAISE EXCEPTION 'CHECK 8 FAILED: authenticated can refund';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.ai_take_quota_for('00000000-0000-0000-0000-0000000000c1', 'listing_draft'); RAISE EXCEPTION 'CHECK 9 FAILED: authenticated can call _for';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.ai_usage; RAISE EXCEPTION 'CHECK 10b FAILED: ai_usage readable by users';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.ai_chat_take_quota('abcdefabcdefabcdefabcdefabcdefabcdefabcd'); RAISE EXCEPTION 'CHECK 10 FAILED: authenticated can call chat quota';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$ BEGIN
  BEGIN PERFORM public.ai_chat_take_quota('abcdefabcdefabcdefabcdefabcdefabcdefabcd'); RAISE EXCEPTION 'CHECK 11 FAILED: anon can call chat quota';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- Trigger functions are not executable by app roles, and no longer broadly granted.
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
   WHERE ns.nspname = 'public' AND p.prorettype = 'pg_catalog.trigger'::regtype
     AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));
  IF n > 0 THEN RAISE EXCEPTION 'CHECK 12 FAILED: % trigger functions still executable', n; END IF;
  IF has_table_privilege('anon', 'public.listings', 'INSERT') THEN RAISE EXCEPTION 'CHECK 13 FAILED: anon can insert listings'; END IF;
  IF has_table_privilege('authenticated', 'public.categories', 'UPDATE') THEN RAISE EXCEPTION 'CHECK 14 FAILED: authenticated can update categories'; END IF;
  IF has_table_privilege('authenticated', 'public.listings', 'TRUNCATE') THEN RAISE EXCEPTION 'CHECK 15 FAILED: truncate still granted'; END IF;
  IF NOT has_any_column_privilege('authenticated', 'public.listings', 'INSERT') THEN RAISE EXCEPTION 'CHECK 16 FAILED: authenticated lost listings INSERT'; END IF;
  IF to_regclass('public.listings_status_created_idx') IS NOT NULL THEN RAISE EXCEPTION 'CHECK 17 FAILED: duplicate index still there'; END IF;
  IF to_regclass('public.listings_feed_idx') IS NULL THEN RAISE EXCEPTION 'CHECK 18 FAILED: feed index missing'; END IF;
END $$;
DO $$ BEGIN RAISE NOTICE '0025/0026 checks passed'; END $$;
ROLLBACK;
