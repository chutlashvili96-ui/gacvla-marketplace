-- Daily limits for the "გაცვლა-ასისტენტი" chat. Visitors may be signed out (the bot helps with registration),
-- so the limit is per anonymous visitor key (a salted hash made by the server, never an IP address) plus one shared cap.
-- Additive and idempotent. Change the numbers below if the Gemini plan changes.
CREATE TABLE IF NOT EXISTS public.ai_chat_usage (
  day DATE NOT NULL,
  bucket TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (day, bucket)
);
ALTER TABLE public.ai_chat_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_chat_usage FROM anon, authenticated;

-- Reserves one chat message. Returns 'ok', 'user_limit' (40 per visitor per day) or 'global_limit' (800 per day in total).
CREATE OR REPLACE FUNCTION public.ai_chat_take_quota(p_visitor TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_day DATE := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
  v_global INTEGER;
  v_visitor INTEGER;
BEGIN
  IF p_visitor IS NULL OR length(p_visitor) < 16 OR length(p_visitor) > 64 THEN
    RAISE EXCEPTION 'Invalid visitor key' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('ai_chat:' || v_day::text));
  DELETE FROM public.ai_chat_usage WHERE day < v_day - 1;
  SELECT COALESCE(count, 0) INTO v_global FROM public.ai_chat_usage WHERE day = v_day AND bucket = '*';
  IF COALESCE(v_global, 0) >= 800 THEN RETURN 'global_limit'; END IF;
  SELECT COALESCE(count, 0) INTO v_visitor FROM public.ai_chat_usage WHERE day = v_day AND bucket = 'v:' || p_visitor;
  IF COALESCE(v_visitor, 0) >= 40 THEN RETURN 'user_limit'; END IF;
  INSERT INTO public.ai_chat_usage (day, bucket, count) VALUES (v_day, '*', 1)
    ON CONFLICT (day, bucket) DO UPDATE SET count = public.ai_chat_usage.count + 1;
  INSERT INTO public.ai_chat_usage (day, bucket, count) VALUES (v_day, 'v:' || p_visitor, 1)
    ON CONFLICT (day, bucket) DO UPDATE SET count = public.ai_chat_usage.count + 1;
  RETURN 'ok';
END;
$function$;
REVOKE ALL ON FUNCTION public.ai_chat_take_quota(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_chat_take_quota(TEXT) TO anon, authenticated;

-- Gives the message back when Gemini itself failed.
CREATE OR REPLACE FUNCTION public.ai_chat_refund_quota(p_visitor TEXT) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$
  UPDATE public.ai_chat_usage SET count = greatest(count - 1, 0)
  WHERE day = (now() AT TIME ZONE 'Asia/Tbilisi')::date AND bucket IN ('*', 'v:' || p_visitor);
$function$;
REVOKE ALL ON FUNCTION public.ai_chat_refund_quota(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_chat_refund_quota(TEXT) TO anon, authenticated;
