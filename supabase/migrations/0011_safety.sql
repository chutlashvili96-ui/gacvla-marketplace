-- 0011: reports + moderation queue + audit log, blocked content, rate limits,
-- user blocks, listing expiry, avatars. Idempotent: safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. Audit log (admin actions)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id UUID,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read audit log" ON public.admin_audit_log;
CREATE POLICY "Admins read audit log" ON public.admin_audit_log FOR SELECT TO authenticated USING (public.is_admin());
REVOKE ALL ON public.admin_audit_log FROM anon, authenticated;
GRANT SELECT ON public.admin_audit_log TO authenticated;

CREATE OR REPLACE FUNCTION public._audit(p_action TEXT, p_target_type TEXT, p_target_id UUID, p_note TEXT)
RETURNS VOID LANGUAGE SQL SECURITY DEFINER SET search_path = ''
AS $function$
  INSERT INTO public.admin_audit_log (admin_id, action, target_type, target_id, note)
  VALUES (auth.uid(), p_action, p_target_type, p_target_id, left(p_note, 500));
$function$;
REVOKE ALL ON FUNCTION public._audit(TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Reports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID REFERENCES public.listings(id) ON DELETE CASCADE,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('prohibited', 'scam', 'spam', 'wrong_category', 'offensive', 'other')),
  details TEXT CHECK (details IS NULL OR char_length(details) <= 1000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  handled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  handled_at TIMESTAMPTZ,
  resolution TEXT,
  CHECK ((listing_id IS NOT NULL) <> (target_user_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_per_listing ON public.reports (reporter_id, listing_id) WHERE status = 'open' AND listing_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_per_user ON public.reports (reporter_id, target_user_id) WHERE status = 'open' AND target_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status, created_at DESC);
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Reporters read own reports" ON public.reports;
CREATE POLICY "Reporters read own reports" ON public.reports FOR SELECT TO authenticated
  USING (reporter_id = (SELECT auth.uid()) OR public.is_admin());
REVOKE ALL ON public.reports FROM anon, authenticated;
GRANT SELECT ON public.reports TO authenticated;

CREATE OR REPLACE FUNCTION public.report_content(
  p_listing_id UUID, p_user_id UUID, p_reason TEXT, p_details TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_id UUID;
  v_owner UUID;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  IF (p_listing_id IS NULL) = (p_user_id IS NULL) THEN RAISE EXCEPTION 'Report exactly one target' USING ERRCODE = '22023'; END IF;
  IF p_reason NOT IN ('prohibited', 'scam', 'spam', 'wrong_category', 'offensive', 'other') THEN
    RAISE EXCEPTION 'Unknown reason' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.reports WHERE reporter_id = auth.uid() AND created_at > now() - interval '24 hours') >= 10 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  IF p_listing_id IS NOT NULL THEN
    SELECT owner_id INTO v_owner FROM public.listings WHERE id = p_listing_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002'; END IF;
    IF v_owner = auth.uid() THEN RAISE EXCEPTION 'Cannot report yourself' USING ERRCODE = '22023'; END IF;
  ELSE
    IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Cannot report yourself' USING ERRCODE = '22023'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002'; END IF;
  END IF;
  BEGIN
    INSERT INTO public.reports (reporter_id, listing_id, target_user_id, reason, details)
    VALUES (auth.uid(), p_listing_id, p_user_id, p_reason, NULLIF(btrim(p_details), '')) RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_reported' USING ERRCODE = 'P0001';
  END;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_reports(p_status TEXT DEFAULT 'open')
RETURNS TABLE (
  id UUID, reason TEXT, details TEXT, status TEXT, created_at TIMESTAMPTZ,
  listing_id UUID, listing_title TEXT, listing_status TEXT,
  target_user_id UUID, target_user_name TEXT,
  reporter_id UUID, reporter_name TEXT, reports_on_target BIGINT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT r.id, r.reason, r.details, r.status, r.created_at,
         r.listing_id, l.title, l.status::TEXT,
         COALESCE(r.target_user_id, l.owner_id), COALESCE(tp.full_name, op.full_name),
         r.reporter_id, rp.full_name,
         (SELECT count(*) FROM public.reports r2
           WHERE r2.listing_id IS NOT DISTINCT FROM r.listing_id AND r2.target_user_id IS NOT DISTINCT FROM r.target_user_id)
  FROM public.reports r
  LEFT JOIN public.listings l ON l.id = r.listing_id
  LEFT JOIN public.profiles tp ON tp.id = r.target_user_id
  LEFT JOIN public.profiles op ON op.id = l.owner_id
  LEFT JOIN public.profiles rp ON rp.id = r.reporter_id
  WHERE (p_status = 'all' OR r.status = p_status)
  ORDER BY r.created_at DESC
  LIMIT 100;
END;
$function$;

-- action: dismiss | remove_listing | suspend_user | resolve (resolve = handled outside the app)
CREATE OR REPLACE FUNCTION public.admin_resolve_report(p_report_id UUID, p_action TEXT, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_report public.reports%ROWTYPE;
  v_owner UUID;
  v_new_status TEXT;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  IF p_action NOT IN ('dismiss', 'remove_listing', 'suspend_user', 'resolve') THEN RAISE EXCEPTION 'Unknown action' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_report FROM public.reports WHERE id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report not found' USING ERRCODE = 'P0002'; END IF;
  IF v_report.listing_id IS NOT NULL THEN SELECT owner_id INTO v_owner FROM public.listings WHERE id = v_report.listing_id; END IF;

  IF p_action = 'remove_listing' THEN
    IF v_report.listing_id IS NULL THEN RAISE EXCEPTION 'Not a listing report' USING ERRCODE = '22023'; END IF;
    PERFORM public.admin_set_listing_status(v_report.listing_id, 'removed');
  ELSIF p_action = 'suspend_user' THEN
    PERFORM public.admin_set_user_suspended(COALESCE(v_report.target_user_id, v_owner), TRUE);
  END IF;

  v_new_status := CASE WHEN p_action = 'dismiss' THEN 'dismissed' ELSE 'resolved' END;
  UPDATE public.reports SET status = v_new_status, handled_by = auth.uid(), handled_at = now(), resolution = COALESCE(NULLIF(btrim(p_note), ''), p_action)
  WHERE status = 'open'
    AND listing_id IS NOT DISTINCT FROM v_report.listing_id
    AND target_user_id IS NOT DISTINCT FROM v_report.target_user_id;
  PERFORM public._audit('report_' || p_action, CASE WHEN v_report.listing_id IS NOT NULL THEN 'listing' ELSE 'user' END,
                        COALESCE(v_report.listing_id, v_report.target_user_id), p_note);
END;
$function$;

REVOKE ALL ON FUNCTION public.report_content(UUID, UUID, TEXT, TEXT), public.admin_list_reports(TEXT), public.admin_resolve_report(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_content(UUID, UUID, TEXT, TEXT), public.admin_list_reports(TEXT), public.admin_resolve_report(UUID, TEXT, TEXT) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Blocked content (vehicles, real estate, prohibited goods). Editable by admins.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blocked_keywords (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword TEXT NOT NULL UNIQUE CHECK (char_length(keyword) >= 3 AND keyword = lower(keyword)),
  reason TEXT NOT NULL DEFAULT 'prohibited',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.blocked_keywords ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins manage blocked keywords" ON public.blocked_keywords;
CREATE POLICY "Admins manage blocked keywords" ON public.blocked_keywords FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
REVOKE ALL ON public.blocked_keywords FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blocked_keywords TO authenticated;

INSERT INTO public.blocked_keywords (keyword, reason) VALUES
  ('ავტომობილ', 'vehicles'), ('ავტომანქანა', 'vehicles'), ('მოტოციკლ', 'vehicles'), ('ავტობუს', 'vehicles'),
  ('სატვირთო მანქანა', 'vehicles'), ('ლეგკოვუშკა', 'vehicles'), ('car for sale', 'vehicles'), ('used car', 'vehicles'),
  ('автомобил', 'vehicles'), ('автомашин', 'vehicles'), ('мотоцикл', 'vehicles'),
  ('ბინა ქირავდება', 'real_estate'), ('ქირავდება ბინა', 'real_estate'), ('ბინის ქირა', 'real_estate'),
  ('იყიდება ბინა', 'real_estate'), ('ბინა იყიდება', 'real_estate'), ('გასაყიდი ბინა', 'real_estate'),
  ('უძრავი ქონება', 'real_estate'), ('მიწის ნაკვეთი', 'real_estate'), ('სახლი იყიდება', 'real_estate'),
  ('იყიდება სახლი', 'real_estate'), ('ქირავდება სახლი', 'real_estate'), ('კომერციული ფართი', 'real_estate'),
  ('apartment for rent', 'real_estate'), ('house for sale', 'real_estate'),
  ('аренда квартир', 'real_estate'), ('продается квартир', 'real_estate'),
  ('ნარკოტიკ', 'prohibited'), ('იარაღი იყიდება', 'prohibited'), ('საბრძოლო ვაზნა', 'prohibited')
ON CONFLICT (keyword) DO NOTHING;

CREATE OR REPLACE FUNCTION public.guard_listing_content()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_text TEXT;
BEGIN
  IF public.is_admin() THEN RETURN NEW; END IF;
  v_text := lower(COALESCE(NEW.title, '') || ' ' || COALESCE(NEW.description, '') || ' ' || COALESCE(NEW.exchange_for, ''));
  IF EXISTS (SELECT 1 FROM public.blocked_keywords k WHERE position(k.keyword IN v_text) > 0) THEN
    RAISE EXCEPTION 'blocked_content' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS listings_guard_content ON public.listings;
CREATE TRIGGER listings_guard_content BEFORE INSERT OR UPDATE OF title, description, exchange_for ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.guard_listing_content();

-- ---------------------------------------------------------------------------
-- 4. Rate limits (admins are exempt)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.limit_listing_creation() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF public.is_admin() THEN RETURN NEW; END IF;
  IF (SELECT count(*) FROM public.listings WHERE owner_id = NEW.owner_id AND created_at > now() - interval '24 hours') >= 15 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS listings_rate_limit ON public.listings;
CREATE TRIGGER listings_rate_limit BEFORE INSERT ON public.listings FOR EACH ROW EXECUTE FUNCTION public.limit_listing_creation();

CREATE OR REPLACE FUNCTION public.limit_message_sending() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF public.is_admin() THEN RETURN NEW; END IF;
  IF (SELECT count(*) FROM public.messages WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 minute') >= 20
     OR (SELECT count(*) FROM public.messages WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 hour') >= 300 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS messages_rate_limit ON public.messages;
CREATE TRIGGER messages_rate_limit BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.limit_message_sending();

CREATE OR REPLACE FUNCTION public.limit_conversation_creation() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF public.is_admin() THEN RETURN NEW; END IF;
  IF (SELECT count(*) FROM public.conversations WHERE buyer_id = NEW.buyer_id AND created_at > now() - interval '24 hours') >= 30 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS conversations_rate_limit ON public.conversations;
CREATE TRIGGER conversations_rate_limit BEFORE INSERT ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.limit_conversation_creation();

-- The contact form is open to everyone, so cap the total per hour.
CREATE OR REPLACE FUNCTION public.limit_contact_messages() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages WHERE created_at > now() - interval '1 hour') >= 100 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS contact_messages_rate_limit ON public.contact_messages;
CREATE TRIGGER contact_messages_rate_limit BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION public.limit_contact_messages();

-- ---------------------------------------------------------------------------
-- 5. User blocks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks" ON public.user_blocks FOR ALL TO authenticated
  USING (blocker_id = (SELECT auth.uid()))
  WITH CHECK (blocker_id = (SELECT auth.uid()) AND public.is_active_user());
REVOKE ALL ON public.user_blocks FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.user_blocks TO authenticated;

CREATE OR REPLACE FUNCTION public.is_blocked_between(p_a UUID, p_b UUID) RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = p_a AND blocked_id = p_b) OR (blocker_id = p_b AND blocked_id = p_a));
$function$;
REVOKE ALL ON FUNCTION public.is_blocked_between(UUID, UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.block_check_conversation() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF public.is_blocked_between(NEW.buyer_id, NEW.seller_id) THEN RAISE EXCEPTION 'blocked' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS conversations_block_check ON public.conversations;
CREATE TRIGGER conversations_block_check BEFORE INSERT ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.block_check_conversation();

CREATE OR REPLACE FUNCTION public.block_check_message() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_conv public.conversations%ROWTYPE;
BEGIN
  SELECT * INTO v_conv FROM public.conversations WHERE id = NEW.conversation_id;
  IF FOUND AND public.is_blocked_between(v_conv.buyer_id, v_conv.seller_id) THEN RAISE EXCEPTION 'blocked' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS messages_block_check ON public.messages;
CREATE TRIGGER messages_block_check BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.block_check_message();

-- ---------------------------------------------------------------------------
-- 6. Listing expiry: active listings untouched for p_days days become 'expired'
--    (their owner can renew them). Called daily by pg_cron or /api/cron/maintenance.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_listing_updated_at() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS listings_touch_updated_at ON public.listings;
CREATE TRIGGER listings_touch_updated_at BEFORE UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.touch_listing_updated_at();

CREATE OR REPLACE FUNCTION public.expire_old_listings(p_days INTEGER DEFAULT 60) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.listings l SET status = 'expired'
  WHERE l.status = 'active'
    AND l.updated_at < now() - make_interval(days => GREATEST(p_days, 7))
    AND NOT EXISTS (SELECT 1 FROM public.market_orders o WHERE o.listing_id = l.id AND o.status IN ('pending_payment', 'paid'));
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.expire_old_listings(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_old_listings(INTEGER) TO service_role;

DO $cron$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron not available; listings will only expire through /api/cron/maintenance';
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    EXECUTE $sql$SELECT cron.schedule('expire-old-listings', '15 3 * * *', 'SELECT public.expire_old_listings(60)')$sql$;
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not schedule expire-old-listings: %', SQLERRM;
END;
$cron$;

-- ---------------------------------------------------------------------------
-- 7. Avatars: public bucket, each user writes only inside their own folder
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Avatars are readable" ON storage.objects;
CREATE POLICY "Avatars are readable" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
DROP POLICY IF EXISTS "Users upload own avatar" ON storage.objects;
CREATE POLICY "Users upload own avatar" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.is_active_user());
DROP POLICY IF EXISTS "Users update own avatar" ON storage.objects;
CREATE POLICY "Users update own avatar" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
DROP POLICY IF EXISTS "Users delete own avatar" ON storage.objects;
CREATE POLICY "Users delete own avatar" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- Public profile now also returns the avatar.
DROP FUNCTION IF EXISTS public.get_public_profile(UUID);
CREATE FUNCTION public.get_public_profile(p_user_id UUID)
RETURNS TABLE (id UUID, full_name TEXT, bio TEXT, city TEXT, member_since TIMESTAMPTZ, active_listings BIGINT, avatar_url TEXT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT p.id, p.full_name, p.bio, p.city, p.created_at,
         (SELECT count(*) FROM public.listings l WHERE l.owner_id = p.id AND l.status = 'active' AND NOT l.removed_by_admin),
         p.avatar_url
  FROM public.profiles p
  WHERE p.id = p_user_id AND NOT COALESCE(p.is_suspended, FALSE);
$function$;
REVOKE ALL ON FUNCTION public.get_public_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(UUID) TO anon, authenticated;
