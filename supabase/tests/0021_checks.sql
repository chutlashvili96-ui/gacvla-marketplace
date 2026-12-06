-- Checks for 0017 (avatar grant), 0018 (custom district) and 0021 (search indexes).
BEGIN;
DO $$ BEGIN
  IF NOT has_column_privilege('authenticated', 'public.profiles', 'avatar_url', 'UPDATE') THEN RAISE EXCEPTION 'CHECK 1 FAILED: avatar_url not updatable'; END IF;
  IF has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE') THEN RAISE EXCEPTION 'CHECK 2 FAILED: role must not be updatable'; END IF;
  IF NOT has_column_privilege('authenticated', 'public.listings', 'district_custom', 'INSERT') THEN RAISE EXCEPTION 'CHECK 3 FAILED: district_custom not insertable'; END IF;
  IF NOT has_column_privilege('authenticated', 'public.listings', 'district_custom', 'UPDATE') THEN RAISE EXCEPTION 'CHECK 4 FAILED: district_custom not updatable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'listings_district_idx') THEN RAISE EXCEPTION 'CHECK 5 FAILED: district index missing'; END IF;
END $$;
DO $$ BEGIN RAISE NOTICE '0021 checks passed'; END $$;
ROLLBACK;
