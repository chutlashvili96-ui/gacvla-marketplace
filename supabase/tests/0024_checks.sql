-- Checks for 0024_ai_moderation_flags.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'other@test.local', '{"full_name":"Other"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{"full_name":"Admin"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000000ad';
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug)
VALUES ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'A free book here', 'tbilisi');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN PERFORM public.ai_flag_listing('00000000-0000-0000-0000-00000000c001', 'prohibited', 'x');
    RAISE EXCEPTION 'CHECK 1 FAILED: non-owner could flag';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  PERFORM public.ai_flag_listing('00000000-0000-0000-0000-00000000c001', 'prohibited', 'ფოტოზე იარაღია');
  PERFORM public.ai_flag_listing('00000000-0000-0000-0000-00000000c001', 'other', 'again');
  BEGIN PERFORM public.ai_flag_listing('00000000-0000-0000-0000-00000000c001', 'nonsense', 'x');
    RAISE EXCEPTION 'CHECK 2 FAILED: unknown reason accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
DO $$ DECLARE n INT; s TEXT; st TEXT; BEGIN
  SELECT count(*) INTO n FROM public.admin_list_reports('open');
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 3 FAILED: expected exactly one open AI report, got %', n; END IF;
  SELECT source INTO s FROM public.admin_list_reports('open');
  IF s <> 'ai' THEN RAISE EXCEPTION 'CHECK 4 FAILED: source is %', s; END IF;
  -- the listing is untouched by flagging
  SELECT status::TEXT INTO st FROM public.listings WHERE id = '00000000-0000-0000-0000-00000000c001';
  IF st <> 'active' THEN RAISE EXCEPTION 'CHECK 5 FAILED: flagging changed the listing (%)', st; END IF;
  PERFORM public.admin_resolve_report((SELECT id FROM public.admin_list_reports('open') LIMIT 1), 'dismiss', 'ok');
  SELECT count(*) INTO n FROM public.admin_list_reports('open');
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 6 FAILED: admin could not dismiss the AI report'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN PERFORM public.admin_list_reports('open'); RAISE EXCEPTION 'CHECK 7 FAILED: non-admin could list reports';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  BEGIN INSERT INTO public.reports (reporter_id, listing_id, reason, source) VALUES (NULL, '00000000-0000-0000-0000-00000000c001', 'spam', 'user');
    RAISE EXCEPTION 'CHECK 8 FAILED: user report without reporter accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  RAISE NOTICE '0024 checks passed';
END $$;
ROLLBACK;
