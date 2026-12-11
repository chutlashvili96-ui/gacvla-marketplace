-- AI quota, server-only versions. Additive and idempotent; safe to run BEFORE the matching code is deployed.
-- Why: ai_take_quota / ai_refund_quota are callable by any signed-in user straight through the REST API, so a user
-- could refund their own usage (unlimited AI) and anyone could burn the shared daily caps. The new *_for functions
-- take the user id as an argument and can only be executed by service_role, i.e. by our own server routes.
-- The old functions are closed in 0026, after the new code is live.

CREATE OR REPLACE FUNCTION public.ai_take_quota_for(p_user UUID, p_kind TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_day DATE := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
  v_user_limit INTEGER;
  v_global_limit INTEGER;
  v_global INTEGER;
  v_user INTEGER;
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'User required' USING ERRCODE = '22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_user AND NOT p.is_suspended) THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  IF p_kind = 'listing_draft' THEN v_user_limit := 15; v_global_limit := 600;
  ELSIF p_kind = 'moderation' THEN v_user_limit := 40; v_global_limit := 600;
  ELSE RAISE EXCEPTION 'Unknown kind' USING ERRCODE = '22023'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('ai_quota:' || p_kind || ':' || v_day::text));
  SELECT COALESCE(sum(count), 0) INTO v_global FROM public.ai_usage WHERE day = v_day AND kind = p_kind;
  IF v_global >= v_global_limit THEN RETURN 'global_limit'; END IF;
  SELECT COALESCE(max(count), 0) INTO v_user FROM public.ai_usage WHERE user_id = p_user AND day = v_day AND kind = p_kind;
  IF v_user >= v_user_limit THEN RETURN 'user_limit'; END IF;
  INSERT INTO public.ai_usage (user_id, day, kind, count) VALUES (p_user, v_day, p_kind, 1)
    ON CONFLICT (user_id, day, kind) DO UPDATE SET count = public.ai_usage.count + 1;
  RETURN 'ok';
END;
$function$;
REVOKE ALL ON FUNCTION public.ai_take_quota_for(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_take_quota_for(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.ai_refund_quota_for(p_user UUID, p_kind TEXT) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$
  UPDATE public.ai_usage SET count = greatest(count - 1, 0)
  WHERE user_id = p_user AND kind = p_kind AND day = (now() AT TIME ZONE 'Asia/Tbilisi')::date;
$function$;
REVOKE ALL ON FUNCTION public.ai_refund_quota_for(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_refund_quota_for(UUID, TEXT) TO service_role;

-- The chat functions keep their signatures; only the grants change in 0026. Make sure service_role can run them now.
GRANT EXECUTE ON FUNCTION public.ai_chat_take_quota(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.ai_chat_refund_quota(TEXT) TO service_role;
