-- Checks for 0034_ai_knowledge.sql. Run as postgres; rolled back.
BEGIN;
-- Logging counts repeats and drops rows that are 90+ days old.
SELECT public.ai_log_question('0123456789abcdef0123456789abcdef', 'როგორ დავამატო განცხადება');
SELECT public.ai_log_question('0123456789abcdef0123456789abcdef', 'როგორ დავამატო განცხადება');
SELECT public.ai_log_question('short', 'ignored: key too short');
SELECT public.ai_log_question('fedcba9876543210fedcba9876543210', 'x');
DO $$ BEGIN
  IF (SELECT times FROM public.ai_chat_questions WHERE key = '0123456789abcdef0123456789abcdef') <> 2 THEN RAISE EXCEPTION 'CHECK 1 FAILED: repeat not counted'; END IF;
  IF (SELECT count(*) FROM public.ai_chat_questions) <> 1 THEN RAISE EXCEPTION 'CHECK 2 FAILED: invalid input was stored'; END IF;
END $$;
UPDATE public.ai_chat_questions SET last_seen = now() - interval '100 days';
SELECT public.ai_log_question('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'ახალი კითხვა სატესტო');
DO $$ BEGIN
  IF (SELECT count(*) FROM public.ai_chat_questions WHERE key = '0123456789abcdef0123456789abcdef') <> 0 THEN RAISE EXCEPTION 'CHECK 3 FAILED: old question kept'; END IF;
END $$;

-- Browser roles cannot touch the tables or call the server-only function.
DO $$ BEGIN
  IF has_table_privilege('authenticated', 'public.ai_knowledge', 'SELECT') OR has_table_privilege('anon', 'public.ai_knowledge', 'SELECT')
     OR has_table_privilege('authenticated', 'public.ai_chat_questions', 'SELECT') THEN RAISE EXCEPTION 'CHECK 4 FAILED: table readable by browser roles'; END IF;
  IF has_function_privilege('authenticated', 'public.ai_log_question(text,text)', 'EXECUTE') OR has_function_privilege('anon', 'public.ai_log_question(text,text)', 'EXECUTE') THEN RAISE EXCEPTION 'CHECK 5 FAILED: ai_log_question callable by browser roles'; END IF;
  IF has_function_privilege('anon', 'public.admin_save_ai_knowledge(uuid,text,text,boolean,uuid)', 'EXECUTE') THEN RAISE EXCEPTION 'CHECK 6 FAILED: anon can call admin function'; END IF;
END $$;

-- A signed-in non-admin is refused by the admin functions.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('00000000-0000-0000-0000-0000000034a1', 'user34@test.local', '{"full_name":"User 34"}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000034a1","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN PERFORM public.admin_save_ai_knowledge(NULL, 'კითხვა', 'პასუხი', true); RAISE EXCEPTION 'CHECK 7 FAILED: user saved knowledge'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM * FROM public.admin_list_ai_questions(); RAISE EXCEPTION 'CHECK 8 FAILED: user listed questions'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- An admin can save, list, change and delete.
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000034a1';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000034a1","role":"authenticated"}', true);
DO $$
DECLARE v_id UUID; v_q UUID;
BEGIN
  SELECT id INTO v_q FROM public.admin_list_ai_questions() LIMIT 1;
  v_id := public.admin_save_ai_knowledge(NULL, 'როგორ დავამატო?', 'დააჭირე „განცხადების დამატება“.', true, v_q);
  IF (SELECT count(*) FROM public.admin_list_ai_knowledge()) <> 1 THEN RAISE EXCEPTION 'CHECK 9 FAILED: entry not listed'; END IF;
  IF (SELECT count(*) FROM public.admin_list_ai_questions()) <> 0 THEN RAISE EXCEPTION 'CHECK 10 FAILED: answered question still open'; END IF;
  PERFORM public.admin_save_ai_knowledge(v_id, 'როგორ დავამატო?', 'ახალი პასუხი', false);
  IF (SELECT active FROM public.admin_list_ai_knowledge() WHERE id = v_id) THEN RAISE EXCEPTION 'CHECK 11 FAILED: entry not switched off'; END IF;
  PERFORM public.admin_delete_ai_knowledge(v_id);
  IF (SELECT count(*) FROM public.admin_list_ai_knowledge()) <> 0 THEN RAISE EXCEPTION 'CHECK 12 FAILED: entry not deleted'; END IF;
  RAISE NOTICE '0034 checks passed';
END $$;
RESET ROLE;
ROLLBACK;
