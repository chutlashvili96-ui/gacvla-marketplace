-- 0010: better search — every word must match (title, description or "exchange for"),
-- title matches rank first, and a trigram index keeps LIKE '%word%' fast as the table grows.
-- Idempotent. Runs with the caller's rights, so listing visibility rules (RLS) still apply.

DO $$
DECLARE
  v_schema TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
        CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
      ELSE
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'pg_trgm not available, search will work without the index: %', SQLERRM;
    END;
  END IF;
  SELECT n.nspname INTO v_schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pg_trgm';
  IF v_schema IS NOT NULL THEN
    EXECUTE format('CREATE INDEX IF NOT EXISTS listings_title_trgm_idx ON public.listings USING gin (lower(title) %I.gin_trgm_ops)', v_schema);
    EXECUTE format('CREATE INDEX IF NOT EXISTS listings_description_trgm_idx ON public.listings USING gin (lower(description) %I.gin_trgm_ops)', v_schema);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS listings_status_created_idx ON public.listings (status, created_at DESC);

CREATE OR REPLACE FUNCTION public.search_listings(
  p_tokens TEXT[] DEFAULT '{}',
  p_city TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_types public.listing_type[] DEFAULT NULL,
  p_hidden_categories TEXT[] DEFAULT '{}',
  p_sort TEXT DEFAULT 'new'
)
RETURNS SETOF public.listings
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT l.*
  FROM public.listings l
  WHERE l.status = 'active'
    AND NOT l.removed_by_admin
    AND (p_types IS NULL OR l.type = ANY (p_types))
    AND (p_category IS NULL OR l.category_slug = p_category)
    AND (p_city IS NULL OR l.city_slug = p_city)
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
    CASE WHEN p_sort = 'popular' THEN l.views END DESC NULLS LAST,
    l.created_at DESC;
$function$;

REVOKE ALL ON FUNCTION public.search_listings(TEXT[], TEXT, TEXT, public.listing_type[], TEXT[], TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_listings(TEXT[], TEXT, TEXT, public.listing_type[], TEXT[], TEXT) TO anon, authenticated;
