-- 0024: AI-assisted moderation. The AI never removes anything: it only adds a report to the existing
-- moderation queue (source = 'ai'), which an admin dismisses or acts on like any other report.
-- Additive and idempotent.
ALTER TABLE public.reports ALTER COLUMN reporter_id DROP NOT NULL;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'user';
DO $$ BEGIN
  ALTER TABLE public.reports ADD CONSTRAINT reports_source_check CHECK (source IN ('user', 'ai'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.reports ADD CONSTRAINT reports_reporter_by_source CHECK (source = 'ai' OR reporter_id IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_ai_per_listing ON public.reports (listing_id) WHERE source = 'ai' AND status = 'open';

-- The admin list now also says where a report came from ("user" or "ai").
DROP FUNCTION IF EXISTS public.admin_list_reports(TEXT);
CREATE OR REPLACE FUNCTION public.admin_list_reports(p_status TEXT DEFAULT 'open')
RETURNS TABLE (
  id UUID, reason TEXT, details TEXT, status TEXT, created_at TIMESTAMPTZ,
  listing_id UUID, listing_title TEXT, listing_status TEXT,
  target_user_id UUID, target_user_name TEXT,
  reporter_id UUID, reporter_name TEXT, reports_on_target BIGINT, source TEXT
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
           WHERE r2.listing_id IS NOT DISTINCT FROM r.listing_id AND r2.target_user_id IS NOT DISTINCT FROM r.target_user_id),
         r.source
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
REVOKE ALL ON FUNCTION public.admin_list_reports(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_reports(TEXT) TO authenticated;

-- Called by the listing owner's browser after publishing, when the AI photo check had a concern.
CREATE OR REPLACE FUNCTION public.ai_flag_listing(p_listing_id UUID, p_reason TEXT, p_details TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  IF p_reason NOT IN ('prohibited', 'scam', 'wrong_category', 'other') THEN RAISE EXCEPTION 'Unknown reason' USING ERRCODE = '22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = p_listing_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;
  IF (SELECT count(*) FROM public.reports r JOIN public.listings l ON l.id = r.listing_id
       WHERE r.source = 'ai' AND l.owner_id = auth.uid() AND r.created_at > now() - interval '24 hours') >= 20 THEN
    RETURN;
  END IF;
  INSERT INTO public.reports (reporter_id, listing_id, reason, details, source)
  VALUES (NULL, p_listing_id, p_reason, left('AI: ' || COALESCE(p_details, ''), 1000), 'ai')
  ON CONFLICT (listing_id) WHERE source = 'ai' AND status = 'open' DO NOTHING;
END;
$function$;
REVOKE ALL ON FUNCTION public.ai_flag_listing(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_flag_listing(UUID, TEXT, TEXT) TO authenticated;
