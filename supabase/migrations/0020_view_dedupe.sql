-- 0020: one counted view per viewer, per listing, per day. Idempotent.
-- Signed-in users are identified by their account, visitors by a hash the server derives (never raw IP).
CREATE TABLE IF NOT EXISTS public.listing_view_log (
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  viewer_key TEXT NOT NULL CHECK (char_length(viewer_key) BETWEEN 8 AND 80),
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (listing_id, viewer_key, day)
);
ALTER TABLE public.listing_view_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.listing_view_log FROM anon, authenticated;

DROP FUNCTION IF EXISTS public.increment_listing_view(UUID);

CREATE OR REPLACE FUNCTION public.increment_listing_view(p_listing_id UUID, p_viewer TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_key TEXT := COALESCE(auth.uid()::TEXT, p_viewer);
  v_new INTEGER;
BEGIN
  IF v_key IS NULL OR char_length(v_key) < 8 THEN RETURN; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.listings
    WHERE id = p_listing_id AND status = 'active' AND owner_id IS DISTINCT FROM auth.uid()
  ) THEN RETURN; END IF;

  INSERT INTO public.listing_view_log (listing_id, viewer_key) VALUES (p_listing_id, left(v_key, 80))
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_new = ROW_COUNT;
  IF v_new = 1 THEN
    UPDATE public.listings SET views = views + 1 WHERE id = p_listing_id;
  END IF;

  -- Housekeeping: now and then drop old log rows.
  IF random() < 0.01 THEN
    DELETE FROM public.listing_view_log WHERE day < CURRENT_DATE - 2;
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.increment_listing_view(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_listing_view(UUID, TEXT) TO anon, authenticated;
