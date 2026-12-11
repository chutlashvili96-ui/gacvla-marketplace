-- Checks for 0023_ai_chat_quota.sql. Run as postgres; everything is rolled back.
BEGIN;
SET LOCAL ROLE service_role; -- since 0026 only the server may call the chat quota functions
DO $$ DECLARE r TEXT; i INT; k TEXT := 'visitor-key-0000000000000001'; BEGIN
  FOR i IN 1..40 LOOP
    r := public.ai_chat_take_quota(k);
    IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 1 FAILED: message % returned %', i, r; END IF;
  END LOOP;
  r := public.ai_chat_take_quota(k);
  IF r <> 'user_limit' THEN RAISE EXCEPTION 'CHECK 2 FAILED: 41st message returned %', r; END IF;
  PERFORM public.ai_chat_refund_quota(k);
  r := public.ai_chat_take_quota(k);
  IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 3 FAILED: refund did not free one message, got %', r; END IF;
  r := public.ai_chat_take_quota('visitor-key-0000000000000002');
  IF r <> 'ok' THEN RAISE EXCEPTION 'CHECK 4 FAILED: another visitor must not be blocked, got %', r; END IF;
  BEGIN PERFORM public.ai_chat_take_quota('short'); RAISE EXCEPTION 'CHECK 5 FAILED: short key accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
END $$;
RESET ROLE;
-- Shared daily cap.
UPDATE public.ai_chat_usage SET count = 800 WHERE bucket = '*';
SET LOCAL ROLE service_role; -- since 0026 only the server may call the chat quota functions
DO $$ DECLARE r TEXT; BEGIN
  r := public.ai_chat_take_quota('visitor-key-0000000000000003');
  IF r <> 'global_limit' THEN RAISE EXCEPTION 'CHECK 7 FAILED: expected global_limit, got %', r; END IF;
END $$;
RESET ROLE;
-- Old rows are cleaned up.
INSERT INTO public.ai_chat_usage (day, bucket, count) VALUES ((now() AT TIME ZONE 'Asia/Tbilisi')::date - 5, 'v:old', 3);
UPDATE public.ai_chat_usage SET count = 0 WHERE bucket = '*' AND day = (now() AT TIME ZONE 'Asia/Tbilisi')::date;
SET LOCAL ROLE service_role; -- since 0026 only the server may call the chat quota functions
SELECT public.ai_chat_take_quota('visitor-key-0000000000000004');
RESET ROLE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.ai_chat_usage WHERE bucket = 'v:old') THEN RAISE EXCEPTION 'CHECK 8 FAILED: old rows not cleaned'; END IF;
  RAISE NOTICE '0023 checks passed';
END $$;
ROLLBACK;
