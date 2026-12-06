-- 0019: more search filters (district, condition, price, date) and ranking with full-text weights. Idempotent.
-- Every word must still match somewhere (substring, so Georgian word endings work, see 0010);
-- ts_rank over a weighted vector (title > "exchange for" > description) orders the relevance sort.

DROP FUNCTION IF EXISTS public.search_listings(TEXT[], TEXT, TEXT, public.listing_type[], TEXT[], TEXT);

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
