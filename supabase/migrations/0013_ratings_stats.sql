-- 0013: ratings after a completed exchange / giveaway, and admin statistics. Idempotent.

CREATE TABLE IF NOT EXISTS public.ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  rater_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ratee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stars SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT CHECK (comment IS NULL OR char_length(comment) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (deal_id, rater_id),
  CHECK (rater_id <> ratee_id)
);
CREATE INDEX IF NOT EXISTS ratings_ratee_idx ON public.ratings (ratee_id, created_at DESC);
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Participants read ratings" ON public.ratings;
CREATE POLICY "Participants read ratings" ON public.ratings FOR SELECT TO authenticated
  USING (rater_id = (SELECT auth.uid()) OR ratee_id = (SELECT auth.uid()) OR public.is_admin());
REVOKE ALL ON public.ratings FROM anon, authenticated;
GRANT SELECT ON public.ratings TO authenticated;

CREATE OR REPLACE FUNCTION public.rate_deal(p_deal_id UUID, p_stars INTEGER, p_comment TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_deal public.deals%ROWTYPE;
  v_ratee UUID;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  IF p_stars IS NULL OR p_stars < 1 OR p_stars > 5 THEN RAISE EXCEPTION 'Stars must be 1-5' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_deal FROM public.deals WHERE id = p_deal_id;
  IF NOT FOUND OR auth.uid() NOT IN (v_deal.giver_id, v_deal.taker_id) THEN RAISE EXCEPTION 'Deal not found' USING ERRCODE = 'P0002'; END IF;
  IF v_deal.status <> 'completed' THEN RAISE EXCEPTION 'Deal is not completed' USING ERRCODE = '22023'; END IF;
  v_ratee := CASE WHEN auth.uid() = v_deal.giver_id THEN v_deal.taker_id ELSE v_deal.giver_id END;
  BEGIN
    INSERT INTO public.ratings (deal_id, rater_id, ratee_id, stars, comment)
    VALUES (p_deal_id, auth.uid(), v_ratee, p_stars, NULLIF(btrim(p_comment), ''));
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_rated' USING ERRCODE = 'P0001';
  END;
END;
$function$;
REVOKE ALL ON FUNCTION public.rate_deal(UUID, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rate_deal(UUID, INTEGER, TEXT) TO authenticated;

-- Public reviews of a user (first name only).
CREATE OR REPLACE FUNCTION public.get_public_reviews(p_user_id UUID, p_limit INTEGER DEFAULT 20)
RETURNS TABLE (stars SMALLINT, comment TEXT, rater_name TEXT, created_at TIMESTAMPTZ)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT r.stars, r.comment, split_part(COALESCE(NULLIF(p.full_name, ''), 'მომხმარებელი'), ' ', 1), r.created_at
  FROM public.ratings r JOIN public.profiles p ON p.id = r.rater_id
  WHERE r.ratee_id = p_user_id
  ORDER BY r.created_at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 50);
$function$;
REVOKE ALL ON FUNCTION public.get_public_reviews(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_reviews(UUID, INTEGER) TO anon, authenticated;

-- Public profile now also returns the rating summary.
DROP FUNCTION IF EXISTS public.get_public_profile(UUID);
CREATE FUNCTION public.get_public_profile(p_user_id UUID)
RETURNS TABLE (id UUID, full_name TEXT, bio TEXT, city TEXT, member_since TIMESTAMPTZ, active_listings BIGINT, avatar_url TEXT, rating_avg NUMERIC, rating_count BIGINT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT p.id, p.full_name, p.bio, p.city, p.created_at,
         (SELECT count(*) FROM public.listings l WHERE l.owner_id = p.id AND l.status = 'active' AND NOT l.removed_by_admin),
         p.avatar_url,
         (SELECT round(avg(r.stars), 1) FROM public.ratings r WHERE r.ratee_id = p.id),
         (SELECT count(*) FROM public.ratings r WHERE r.ratee_id = p.id)
  FROM public.profiles p
  WHERE p.id = p_user_id AND NOT COALESCE(p.is_suspended, FALSE);
$function$;
REVOKE ALL ON FUNCTION public.get_public_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(UUID) TO anon, authenticated;

-- Admin statistics in one call.
CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS TABLE (users_total BIGINT, users_7d BIGINT, deals_completed BIGINT, deals_open BIGINT, reports_open BIGINT, conversations_7d BIGINT, ratings_total BIGINT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT
    (SELECT count(*) FROM public.profiles),
    (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    (SELECT count(*) FROM public.deals WHERE status = 'completed'),
    (SELECT count(*) FROM public.deals WHERE status IN ('proposed', 'accepted')),
    (SELECT count(*) FROM public.reports WHERE status = 'open'),
    (SELECT count(*) FROM public.conversations WHERE created_at > now() - interval '7 days'),
    (SELECT count(*) FROM public.ratings);
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO authenticated;
