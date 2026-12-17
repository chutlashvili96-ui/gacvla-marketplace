-- 0031: pinned ("გამორჩეული") listings. Idempotent. Requires 0030_admin_delete_listings.sql.
--
-- An administrator pins a listing for a number of days. While pinned_until is in the future the
-- listing is shown in the "featured" row and hero block on the home page and first in search and
-- category lists. Owners cannot set the column (the column grants of migration 0006 do not list it).
-- Pinning needs no payment and no cron: when the time runs out the listing simply stops counting as pinned.

ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS pinned_until TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS listings_pinned_idx ON public.listings (pinned_until DESC) WHERE pinned_until IS NOT NULL;

CREATE OR REPLACE FUNCTION public.admin_pin_listing(p_listing_id UUID, p_days INTEGER)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_listing public.listings%ROWTYPE;
  v_until TIMESTAMPTZ;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 90 THEN
    RAISE EXCEPTION 'Choose between 1 and 90 days' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_listing.status <> 'active' OR v_listing.removed_by_admin THEN
    RAISE EXCEPTION 'Only an active listing can be pinned' USING ERRCODE = '22023';
  END IF;
  -- Pinning again counts from now; it does not stack on the time that is left.
  v_until := now() + make_interval(days => p_days);
  UPDATE public.listings SET pinned_until = v_until WHERE id = p_listing_id;
  PERFORM public._audit('pin_listing', 'listing', p_listing_id,
                        format('№%s, %s days: %s', v_listing.listing_no, p_days, v_listing.title));
  RETURN v_until;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_unpin_listing(p_listing_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_listing public.listings%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;
  UPDATE public.listings SET pinned_until = NULL WHERE id = p_listing_id;
  PERFORM public._audit('unpin_listing', 'listing', p_listing_id,
                        format('№%s: %s', v_listing.listing_no, v_listing.title));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_pin_listing(UUID, INTEGER), public.admin_unpin_listing(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pin_listing(UUID, INTEGER), public.admin_unpin_listing(UUID) TO authenticated;

-- Search: pinned listings first (same function as 0019, one extra ORDER BY term).
CREATE OR REPLACE FUNCTION public.search_listings(
  p_tokens TEXT[] DEFAULT '{}',
  p_city TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_types public.listing_type[] DEFAULT NULL,
  p_hidden_categories TEXT[] DEFAULT '{}',
  p_sort TEXT DEFAULT 'new',
  p_district TEXT DEFAULT NULL,
  p_condition TEXT DEFAULT NULL,
  p_min_price INTEGER DEFAULT NULL,
  p_max_price INTEGER DEFAULT NULL,
  p_since TIMESTAMPTZ DEFAULT NULL
)
RETURNS SETOF public.listings
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  WITH q AS (
    SELECT CASE WHEN count(*) = 0 THEN NULL
      ELSE to_tsquery('simple', string_agg(w || ':*', ' | ')) END AS tsq
    FROM (
      SELECT regexp_replace(t, '[&|!:*()''"\\<>\s]', '', 'g') AS w FROM unnest(COALESCE(p_tokens, '{}')) AS t
    ) x WHERE w <> ''
  )
  SELECT l.*
  FROM public.listings l CROSS JOIN q
  WHERE l.status = 'active'
    AND NOT l.removed_by_admin
    AND (p_types IS NULL OR l.type = ANY (p_types))
    AND (p_category IS NULL OR l.category_slug = p_category)
    AND (p_city IS NULL OR l.city_slug = p_city)
    AND (p_district IS NULL OR l.district_slug = p_district)
    AND (p_condition IS NULL OR l.condition::TEXT = p_condition)
    AND (p_min_price IS NULL OR l.price_gel >= p_min_price)
    AND (p_max_price IS NULL OR l.price_gel <= p_max_price)
    AND (p_since IS NULL OR l.created_at >= p_since)
    AND NOT (l.category_slug = ANY (COALESCE(p_hidden_categories, '{}')))
    AND NOT EXISTS (
      SELECT 1 FROM unnest(COALESCE(p_tokens, '{}')) AS t(token)
      WHERE NOT (
        lower(l.title) LIKE '%' || replace(replace(replace(t.token, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        OR lower(COALESCE(l.description, '')) LIKE '%' || replace(replace(replace(t.token, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        OR lower(COALESCE(l.exchange_for, '')) LIKE '%' || replace(replace(replace(t.token, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      )
    )
  ORDER BY
    -- Pinned listings (migration 0031) come first when sorting by newest or relevance.
    CASE WHEN p_sort IN ('new', 'relevance') AND l.pinned_until > now() THEN 0 ELSE 1 END,
    CASE WHEN p_sort = 'relevance' THEN (
      SELECT count(*) FROM unnest(COALESCE(p_tokens, '{}')) AS t(token)
      WHERE lower(l.title) LIKE '%' || replace(replace(replace(t.token, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    ) END DESC NULLS LAST,
    CASE WHEN p_sort = 'relevance' AND q.tsq IS NOT NULL THEN ts_rank(
      '{0.1, 0.2, 0.5, 1.0}',
      setweight(to_tsvector('simple', COALESCE(l.title, '')), 'A')
        || setweight(to_tsvector('simple', COALESCE(l.exchange_for, '')), 'B')
        || setweight(to_tsvector('simple', COALESCE(l.description, '')), 'C'),
      q.tsq) END DESC NULLS LAST,
    CASE WHEN p_sort = 'popular' THEN l.views END DESC NULLS LAST,
    CASE WHEN p_sort = 'price_asc' THEN l.price_gel END ASC NULLS LAST,
    CASE WHEN p_sort = 'price_desc' THEN l.price_gel END DESC NULLS LAST,
    CASE WHEN p_sort = 'old' THEN l.created_at END ASC,
    l.created_at DESC;
$function$;

REVOKE ALL ON FUNCTION public.search_listings(TEXT[], TEXT, TEXT, public.listing_type[], TEXT[], TEXT, TEXT, TEXT, INTEGER, INTEGER, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_listings(TEXT[], TEXT, TEXT, public.listing_type[], TEXT[], TEXT, TEXT, TEXT, INTEGER, INTEGER, TIMESTAMPTZ) TO anon, authenticated;
