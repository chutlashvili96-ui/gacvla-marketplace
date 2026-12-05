-- Checks for 0011_safety.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'other@test.local', '{"full_name":"Other"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000000ad';
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug)
VALUES ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'A free book here', 'tbilisi');
INSERT INTO public.conversations (id, listing_id, buyer_id, seller_id)
VALUES ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ DECLARE n INT; BEGIN
  -- 1 blocked keyword
  BEGIN
    INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Used car for sale', 'tbilisi');
    RAISE EXCEPTION 'CHECK 1 FAILED: blocked keyword accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'blocked_content' THEN RAISE; END IF;
  END;
  -- 2 normal listing ok
  INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
  VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Another nice book', 'tbilisi');
  -- 3 listing rate limit (15/day: 2 exist already)
  FOR i IN 1..13 LOOP
    INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Book number ' || i, 'tbilisi');
  END LOOP;
  BEGIN
    INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'One too many', 'tbilisi');
    RAISE EXCEPTION 'CHECK 3 FAILED: rate limit not enforced';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'rate_limited' THEN RAISE; END IF;
  END;
  -- 4 cannot read audit log / reports of others
  SELECT count(*) INTO n FROM public.admin_audit_log;
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 4 FAILED'; END IF;
  -- 5 cannot report own listing
  BEGIN
    PERFORM public.report_content('00000000-0000-0000-0000-00000000c001', NULL, 'spam');
    RAISE EXCEPTION 'CHECK 5 FAILED: self report accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ DECLARE n INT; BEGIN
  PERFORM public.report_content('00000000-0000-0000-0000-00000000c001', NULL, 'scam', 'looks fake');
  BEGIN
    PERFORM public.report_content('00000000-0000-0000-0000-00000000c001', NULL, 'scam');
    RAISE EXCEPTION 'CHECK 6 FAILED: duplicate report accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'already_reported' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_list_reports();
    RAISE EXCEPTION 'CHECK 7 FAILED: non-admin lists reports';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- block: b2 blocks a1, then messaging fails
  INSERT INTO public.messages (conversation_id, sender_id, body) VALUES ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000b2', 'hi');
  INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1');
  BEGIN
    INSERT INTO public.messages (conversation_id, sender_id, body) VALUES ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000b2', 'again');
    RAISE EXCEPTION 'CHECK 8 FAILED: message sent despite block';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'blocked' THEN RAISE; END IF;
  END;
  DELETE FROM public.user_blocks WHERE blocker_id = '00000000-0000-0000-0000-0000000000b2';
  INSERT INTO public.messages (conversation_id, sender_id, body) VALUES ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000b2', 'works again');
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
DO $$ DECLARE n INT; r UUID; BEGIN
  SELECT count(*) INTO n FROM public.admin_list_reports('open');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 9 FAILED: expected 1 open report, got %', n; END IF;
  SELECT id INTO r FROM public.admin_list_reports('open') LIMIT 1;
  PERFORM public.admin_resolve_report(r, 'remove_listing', 'scam confirmed');
  SELECT count(*) INTO n FROM public.admin_audit_log;
  IF n < 1 THEN RAISE EXCEPTION 'CHECK 10 FAILED: no audit entry'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT status FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001')::TEXT <> 'removed' THEN
    RAISE EXCEPTION 'CHECK 11 FAILED: listing not removed';
  END IF;
  IF (SELECT status FROM public.reports LIMIT 1) <> 'resolved' THEN RAISE EXCEPTION 'CHECK 12 FAILED'; END IF;
  -- expiry
  UPDATE public.listings SET status = 'active' WHERE id = '00000000-0000-0000-0000-00000000c001';
  ALTER TABLE public.listings DISABLE TRIGGER listings_touch_updated_at;
  UPDATE public.listings SET updated_at = now() - interval '90 days' WHERE id = '00000000-0000-0000-0000-00000000c001';
  ALTER TABLE public.listings ENABLE TRIGGER listings_touch_updated_at;
  IF public.expire_old_listings(60) < 1 THEN RAISE EXCEPTION 'CHECK 13 FAILED: not expired'; END IF;
  RAISE NOTICE '0011 checks passed';
END $$;
ROLLBACK;
