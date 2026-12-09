-- AI usage limits: protects the free Gemini quota from abuse. Additive and idempotent.
-- Limits (per day, Tbilisi time): listing_draft 15 per user / 600 total; moderation 40 per user / 600 total.
-- Change the numbers in ai_take_quota() below if the Gemini plan changes.

CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('listing_draft', 'moderation')),
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (user_id, day, kind)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM anon, authenticated;

-- Reserves one AI request. Returns 'ok', 'user_limit' or 'global_limit'.
CREATE OR REPLACE FUNCTION public.ai_take_quota(p_kind TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_day DATE := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
  v_user_limit INTEGER;
  v_global_limit INTEGER;
  v_global INTEGER;
  v_user INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  IF p_kind = 'listing_draft' THEN v_user_limit := 15; v_global_limit := 600;
  ELSIF p_kind = 'moderation' THEN v_user_limit := 40; v_global_limit := 600;
  ELSE RAISE EXCEPTION 'Unknown kind' USING ERRCODE = '22023'; END IF;

  -- One request at a time per kind and day, so the shared cap stays exact.
  PERFORM pg_advisory_xact_lock(hashtext('ai_quota:' || p_kind || ':' || v_day::text));
  SELECT COALESCE(sum(count), 0) INTO v_global FROM public.ai_usage WHERE day = v_day AND kind = p_kind;
  IF v_global >= v_global_limit THEN RETURN 'global_limit'; END IF;
  SELECT COALESCE(max(count), 0) INTO v_user FROM public.ai_usage WHERE user_id = auth.uid() AND day = v_day AND kind = p_kind;
  IF v_user >= v_user_limit THEN RETURN 'user_limit'; END IF;
  INSERT INTO public.ai_usage (user_id, day, kind, count) VALUES (auth.uid(), v_day, p_kind, 1)
    ON CONFLICT (user_id, day, kind) DO UPDATE SET count = public.ai_usage.count + 1;
  RETURN 'ok';
END;
$function$;
REVOKE ALL ON FUNCTION public.ai_take_quota(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_take_quota(TEXT) TO authenticated;

-- Gives the request back when Gemini itself failed (the user should not lose a try for that).
CREATE OR REPLACE FUNCTION public.ai_refund_quota(p_kind TEXT) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$
  UPDATE public.ai_usage SET count = greatest(count - 1, 0)
  WHERE user_id = auth.uid() AND kind = p_kind AND day = (now() AT TIME ZONE 'Asia/Tbilisi')::date;
$function$;
REVOKE ALL ON FUNCTION public.ai_refund_quota(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_refund_quota(TEXT) TO authenticated;
