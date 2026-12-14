-- Checks for 0029_purge_removed_listings.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000029a1', 'o29@test.local'),
  ('00000000-0000-0000-0000-0000000029b2', 'b29@test.local');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug) VALUES
  ('00000000-0000-0000-0000-00000029c001', '00000000-0000-0000-0000-0000000029a1', 'free', 'books', 'Zzq29 plain', 'tbilisi'),
  ('00000000-0000-0000-0000-00000029c002', '00000000-0000-0000-0000-0000000029a1', 'free', 'books', 'Zzq29 reported', 'tbilisi'),
  ('00000000-0000-0000-0000-00000029c003', '00000000-0000-0000-0000-0000000029a1', 'free', 'books', 'Zzq29 fresh', 'tbilisi');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug) VALUES
  ('00000000-0000-0000-0000-00000029c004', '00000000-0000-0000-0000-0000000029a1', 'free', 'books', 'Zzq29 swapped', 'tbilisi');
INSERT INTO public.conversations (id, listing_id, buyer_id, seller_id) VALUES
  ('00000000-0000-0000-0000-00000029d004', '00000000-0000-0000-0000-00000029c004', '00000000-0000-0000-0000-0000000029b2', '00000000-0000-0000-0000-0000000029a1');
INSERT INTO public.deals (conversation_id, listing_id, giver_id, taker_id, status) VALUES
  ('00000000-0000-0000-0000-00000029d004', '00000000-0000-0000-0000-00000029c004', '00000000-0000-0000-0000-0000000029a1', '00000000-0000-0000-0000-0000000029b2', 'completed');
INSERT INTO public.reports (reporter_id, listing_id, reason) VALUES
  ('00000000-0000-0000-0000-0000000029b2', '00000000-0000-0000-0000-00000029c002', 'scam');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000029a1","role":"authenticated"}', true);
DO $$
DECLARE n INTEGER;
BEGIN
  -- A reported listing cannot be erased directly by its owner.
  DELETE FROM public.listings WHERE id = '00000000-0000-0000-0000-00000029c002';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 1 FAILED: reported listing erased'; END IF;
  PERFORM public.set_listing_status('00000000-0000-0000-0000-00000029c001', 'removed');
  PERFORM public.set_listing_status('00000000-0000-0000-0000-00000029c002', 'removed');
  BEGIN
    PERFORM public.set_listing_status('00000000-0000-0000-0000-00000029c001', 'active');
    RAISE EXCEPTION 'CHECK 2 FAILED: owner restored a deleted listing';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  DELETE FROM public.listings WHERE id = '00000000-0000-0000-0000-00000029c001';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 3 FAILED: deleted listing erased before 30 days'; END IF;
  BEGIN
    PERFORM public.purge_removed_listings(ARRAY['00000000-0000-0000-0000-00000029c001']::UUID[]);
    RAISE EXCEPTION 'CHECK 4 FAILED: a user ran the purge';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  -- The upload wizard can still undo a listing it has just created.
  DELETE FROM public.listings WHERE id = '00000000-0000-0000-0000-00000029c003';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 5 FAILED: new listing could not be undone'; END IF;
END $$;
RESET ROLE;

DO $$
DECLARE n INTEGER;
BEGIN
  IF (SELECT count(*) FROM public.listings WHERE title LIKE 'Zzq29%' AND removed_at IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'CHECK 6 FAILED: removed_at not set'; END IF;
  IF EXISTS (SELECT 1 FROM public.purgeable_listings() p WHERE p::TEXT LIKE '%29c00%') THEN
    RAISE EXCEPTION 'CHECK 7 FAILED: purged too early'; END IF;
  -- Age both. The trigger keeps the old value on update, so switch it off to move the clock.
  ALTER TABLE public.listings DISABLE TRIGGER listings_set_removed_at;
  UPDATE public.listings SET removed_at = now() - INTERVAL '31 days' WHERE title LIKE 'Zzq29%';
  ALTER TABLE public.listings ENABLE TRIGGER listings_set_removed_at;
  n := public.purge_removed_listings(ARRAY['00000000-0000-0000-0000-00000029c001', '00000000-0000-0000-0000-00000029c002']::UUID[]);
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 8 FAILED: purged %', n; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE title = 'Zzq29 reported') THEN
    RAISE EXCEPTION 'CHECK 9 FAILED: reported listing was erased'; END IF;
END $$;
-- A completed exchange survives, so it can still be rated after the owner deleted the listing.
UPDATE public.listings SET status = 'removed' WHERE title = 'Zzq29 swapped';
ALTER TABLE public.listings DISABLE TRIGGER listings_set_removed_at;
UPDATE public.listings SET removed_at = now() - INTERVAL '31 days' WHERE title = 'Zzq29 swapped';
ALTER TABLE public.listings ENABLE TRIGGER listings_set_removed_at;
DO $$
BEGIN
  IF public.purge_removed_listings(ARRAY['00000000-0000-0000-0000-00000029c004']::UUID[]) <> 0 THEN
    RAISE EXCEPTION 'CHECK 10 FAILED: completed deal erased'; END IF;
END $$;
DO $$ BEGIN RAISE NOTICE '0029 checks passed'; END $$;
ROLLBACK;
