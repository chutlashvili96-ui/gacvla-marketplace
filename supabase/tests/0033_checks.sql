-- Checks for 0033_views_do_not_touch.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000033a1', 'owner33@test.local', '{"full_name":"Owner 33"}');
INSERT INTO public.listings (id, owner_id, type, status, category_slug, title, city_slug) VALUES
  ('33000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000033a1', 'free', 'active', 'books', 'Old viewed 33', 'tbilisi'),
  ('33000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000033a1', 'free', 'active', 'books', 'Old unviewed 33', 'tbilisi');
ALTER TABLE public.listings DISABLE TRIGGER listings_touch_updated_at;
UPDATE public.listings SET updated_at = now() - interval '90 days' WHERE id IN ('33000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000002');
ALTER TABLE public.listings ENABLE TRIGGER listings_touch_updated_at;

-- A view does not refresh updated_at...
UPDATE public.listings SET views = views + 1 WHERE id = '33000000-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT updated_at FROM public.listings WHERE id = '33000000-0000-0000-0000-000000000001') > now() - interval '80 days' THEN RAISE EXCEPTION 'CHECK 1 FAILED: a view refreshed updated_at'; END IF;
END $$;
-- ...so both old listings expire.
SELECT public.expire_old_listings(60);
DO $$ BEGIN
  IF (SELECT status FROM public.listings WHERE id = '33000000-0000-0000-0000-000000000001') <> 'expired' THEN RAISE EXCEPTION 'CHECK 2 FAILED: viewed listing did not expire'; END IF;
  IF (SELECT status FROM public.listings WHERE id = '33000000-0000-0000-0000-000000000002') <> 'expired' THEN RAISE EXCEPTION 'CHECK 3 FAILED: unviewed listing did not expire'; END IF;
END $$;
-- A real edit still refreshes updated_at.
UPDATE public.listings SET title = 'Edited 33' WHERE id = '33000000-0000-0000-0000-000000000002';
DO $$ BEGIN
  IF (SELECT updated_at FROM public.listings WHERE id = '33000000-0000-0000-0000-000000000002') < now() - interval '1 minute' THEN RAISE EXCEPTION 'CHECK 4 FAILED: an edit did not refresh updated_at'; END IF;
  RAISE NOTICE '0033 checks passed';
END $$;
ROLLBACK;
