-- 0012: optional WhatsApp / Telegram contact. A phone number is only ever shown to a
-- signed-in user, only for a live listing, and only if its owner opted in per app.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telegram_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telegram_username TEXT;
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_telegram_username_check
    CHECK (telegram_username IS NULL OR telegram_username ~ '^[A-Za-z0-9_]{5,32}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

GRANT UPDATE (whatsapp_enabled, telegram_enabled, telegram_username) ON public.profiles TO authenticated;

DROP FUNCTION IF EXISTS public.get_listing_contact(UUID);
CREATE FUNCTION public.get_listing_contact(p_listing_id UUID)
RETURNS TABLE (whatsapp_phone TEXT, telegram_phone TEXT, telegram_username TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_owner UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_user() THEN RETURN; END IF;
  SELECT l.owner_id INTO v_owner FROM public.listings l
  WHERE l.id = p_listing_id AND l.status IN ('active', 'reserved') AND NOT l.removed_by_admin;
  IF v_owner IS NULL OR v_owner = auth.uid() THEN RETURN; END IF;
  IF public.is_blocked_between(auth.uid(), v_owner) THEN RETURN; END IF;
  RETURN QUERY
  SELECT CASE WHEN p.whatsapp_enabled THEN p.phone END,
         CASE WHEN p.telegram_enabled AND p.telegram_username IS NULL THEN p.phone END,
         CASE WHEN p.telegram_enabled THEN p.telegram_username END
  FROM public.profiles p
  WHERE p.id = v_owner AND NOT COALESCE(p.is_suspended, FALSE)
    AND (p.whatsapp_enabled OR p.telegram_enabled);
END;
$function$;
REVOKE ALL ON FUNCTION public.get_listing_contact(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_listing_contact(UUID) TO authenticated;
