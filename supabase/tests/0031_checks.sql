-- Checks for 0031_pinned_listings.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000031a1', 'o31@test.local', '{"full_name":"Owner 31"}'),
  ('00000000-0000-0000-0000-0000000031ad', 'a31@test.local', '{"full_name":"Admin 31"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000031ad';
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug, created_at) VALUES
  ('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000031a1', 'free', 'books', 'Zzq31 old pinned', 'tbilisi', now() - INTERVAL '3 days'),
  ('31000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000031a1', 'free', 'books', 'Zzq31 new plain', 'tbilisi', now()),
  ('31000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000031a1', 'free', 'books', 'Zzq31 draft', 'tbilisi', now());
UPDATE public.listings SET status = 'draft' WHERE id = '31000000-0000-0000-0000-000000000003';

-- An owner can neither pin their own listing nor change a pin.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031a1","role":"authenticated"}', true);
DO $$
BEGIN
  BEGIN
    UPDATE public.listings SET pinned_until = now() + INTERVAL '30 days' WHERE id = '31000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'CHECK 1 FAILED: owner set pinned_until';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.admin_pin_listing('31000000-0000-0000-0000-000000000001', 7);
    RAISE EXCEPTION 'CHECK 2 FAILED: owner ran admin_pin_listing';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031ad","role":"authenticated"}', true);
DO $$
DECLARE v_until TIMESTAMPTZ; first_title TEXT;
BEGIN
  v_until := public.admin_pin_listing('31000000-0000-0000-0000-000000000001', 7);
  IF v_until < now() + INTERVAL '6 days 23 hours' OR v_until > now() + INTERVAL '7 days 1 hour' THEN
    RAISE EXCEPTION 'CHECK 3 FAILED: pinned until %', v_until; END IF;
  BEGIN PERFORM public.admin_pin_listing('31000000-0000-0000-0000-000000000001', 0);
    RAISE EXCEPTION 'CHECK 4 FAILED: 0 days accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.admin_pin_listing('31000000-0000-0000-0000-000000000001', 91);
    RAISE EXCEPTION 'CHECK 5 FAILED: 91 days accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.admin_pin_listing('31000000-0000-0000-0000-000000000003', 7);
    RAISE EXCEPTION 'CHECK 6 FAILED: draft pinned';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM public.admin_audit_log WHERE action = 'pin_listing' AND target_id = '31000000-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'CHECK 7 FAILED: pin not audited'; END IF;
END $$;

-- Search: the older pinned listing comes before the newer plain one (newest sort), but not when sorting by price.
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$
DECLARE first_title TEXT;
BEGIN
  SELECT title INTO first_title FROM public.search_listings(ARRAY['zzq31'], NULL, NULL, NULL, '{}', 'new') LIMIT 1;
  IF first_title <> 'Zzq31 old pinned' THEN RAISE EXCEPTION 'CHECK 8 FAILED: first is %', first_title; END IF;
  SELECT title INTO first_title FROM public.search_listings(ARRAY['zzq31'], NULL, NULL, NULL, '{}', 'old') LIMIT 1;
  IF first_title <> 'Zzq31 old pinned' THEN RAISE EXCEPTION 'CHECK 9 unexpected: %', first_title; END IF; -- oldest first anyway
  SELECT title INTO first_title FROM public.search_listings(ARRAY['zzq31'], NULL, NULL, NULL, '{}', 'popular') LIMIT 1;
  IF first_title <> 'Zzq31 new plain' THEN RAISE EXCEPTION 'CHECK 10 FAILED: popular sort ignored views order: %', first_title; END IF;
END $$;
RESET ROLE;

-- An expired pin stops counting; unpin clears it.
UPDATE public.listings SET pinned_until = now() - INTERVAL '1 minute' WHERE id = '31000000-0000-0000-0000-000000000001';
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
DO $$
DECLARE first_title TEXT;
BEGIN
  SELECT title INTO first_title FROM public.search_listings(ARRAY['zzq31'], NULL, NULL, NULL, '{}', 'new') LIMIT 1;
  IF first_title <> 'Zzq31 new plain' THEN RAISE EXCEPTION 'CHECK 11 FAILED: expired pin still first: %', first_title; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000031ad","role":"authenticated"}', true);
DO $$
BEGIN
  PERFORM public.admin_pin_listing('31000000-0000-0000-0000-000000000001', 7);
  PERFORM public.admin_unpin_listing('31000000-0000-0000-0000-000000000001');
  IF (SELECT pinned_until FROM public.listings WHERE id = '31000000-0000-0000-0000-000000000001') IS NOT NULL THEN
    RAISE EXCEPTION 'CHECK 12 FAILED: still pinned'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0031 checks passed'; END $$;
ROLLBACK;
