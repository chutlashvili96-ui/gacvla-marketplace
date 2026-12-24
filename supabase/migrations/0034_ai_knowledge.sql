-- 0034: AI assistant knowledge base. Idempotent. Requires 0033.
--
-- 1) ai_chat_questions: anonymised questions people ask the help chat (the server strips e-mails, phone
--    numbers, links and long numbers before saving; no user id, no IP). Counted by a hash of the
--    normalised text. Rows not seen for 90 days are deleted.
-- 2) ai_knowledge: answers an ADMIN wrote or approved. The chat reads the active ones on every reply.
-- Nothing in the chat learns automatically: only what an administrator saved reaches the model.
-- Both tables are closed to the browser roles; the server (service role) and admin-only functions use them.

CREATE TABLE IF NOT EXISTS public.ai_chat_questions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key        TEXT NOT NULL UNIQUE,
  question   TEXT NOT NULL CHECK (char_length(question) BETWEEN 8 AND 200),
  times      INTEGER NOT NULL DEFAULT 1,
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'answered', 'ignored')),
  first_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_knowledge (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question   TEXT NOT NULL CHECK (char_length(question) BETWEEN 3 AND 300),
  answer     TEXT NOT NULL CHECK (char_length(answer) BETWEEN 3 AND 1200),
  active     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_chat_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_knowledge ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_chat_questions, public.ai_knowledge FROM PUBLIC, anon, authenticated;

-- Server only: remember a question (already anonymised by the app).
CREATE OR REPLACE FUNCTION public.ai_log_question(p_key TEXT, p_question TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_key IS NULL OR char_length(p_key) NOT BETWEEN 16 AND 80 THEN RETURN; END IF;
  IF p_question IS NULL OR char_length(p_question) NOT BETWEEN 8 AND 200 THEN RETURN; END IF;
  DELETE FROM public.ai_chat_questions WHERE last_seen < now() - interval '90 days';
  INSERT INTO public.ai_chat_questions (key, question) VALUES (p_key, p_question)
  ON CONFLICT (key) DO UPDATE SET times = public.ai_chat_questions.times + 1, last_seen = now();
END;
$function$;

-- Admin: most asked questions that nobody has answered yet.
CREATE OR REPLACE FUNCTION public.admin_list_ai_questions(p_limit INTEGER DEFAULT 40)
RETURNS TABLE (id UUID, question TEXT, times INTEGER, last_seen TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT q.id, q.question, q.times, q.last_seen FROM public.ai_chat_questions q
    WHERE q.status = 'new' ORDER BY q.times DESC, q.last_seen DESC LIMIT LEAST(GREATEST(p_limit, 1), 100);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_ignore_ai_question(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  UPDATE public.ai_chat_questions SET status = 'ignored' WHERE id = p_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_ai_knowledge()
RETURNS TABLE (id UUID, question TEXT, answer TEXT, active BOOLEAN, updated_at TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT k.id, k.question, k.answer, k.active, k.updated_at FROM public.ai_knowledge k ORDER BY k.updated_at DESC LIMIT 200;
END;
$function$;

-- Create (p_id NULL) or change an entry; p_from_question marks the asked question as answered.
CREATE OR REPLACE FUNCTION public.admin_save_ai_knowledge(p_id UUID, p_question TEXT, p_answer TEXT, p_active BOOLEAN, p_from_question UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_id UUID;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.ai_knowledge (question, answer, active) VALUES (btrim(p_question), btrim(p_answer), COALESCE(p_active, true)) RETURNING id INTO v_id;
  ELSE
    UPDATE public.ai_knowledge SET question = btrim(p_question), answer = btrim(p_answer), active = COALESCE(p_active, active), updated_at = now()
    WHERE id = p_id RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Entry not found' USING ERRCODE = 'P0002'; END IF;
  END IF;
  IF p_from_question IS NOT NULL THEN
    UPDATE public.ai_chat_questions SET status = 'answered' WHERE id = p_from_question;
  END IF;
  PERFORM public._audit('ai_knowledge_save', 'ai_knowledge', v_id, left(btrim(p_question), 120));
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_ai_knowledge(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.ai_knowledge WHERE id = p_id;
  PERFORM public._audit('ai_knowledge_delete', 'ai_knowledge', p_id, NULL);
END;
$function$;

REVOKE ALL ON FUNCTION public.ai_log_question(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_log_question(TEXT, TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.admin_list_ai_questions(INTEGER), public.admin_ignore_ai_question(UUID), public.admin_list_ai_knowledge(),
  public.admin_save_ai_knowledge(UUID, TEXT, TEXT, BOOLEAN, UUID), public.admin_delete_ai_knowledge(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_ai_questions(INTEGER), public.admin_ignore_ai_question(UUID), public.admin_list_ai_knowledge(),
  public.admin_save_ai_knowledge(UUID, TEXT, TEXT, BOOLEAN, UUID), public.admin_delete_ai_knowledge(UUID) TO authenticated;
-- The chat reads active entries with the service role (it bypasses RLS), so no browser role needs table access.
