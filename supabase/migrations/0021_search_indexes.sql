-- 0021: speed up the search filters. Idempotent; trigram index only if pg_trgm exists.
DO $$
DECLARE v_schema TEXT;
BEGIN
  SELECT n.nspname INTO v_schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pg_trgm';
  IF v_schema IS NOT NULL THEN
    EXECUTE format('CREATE INDEX IF NOT EXISTS listings_exchange_for_trgm_idx ON public.listings USING gin (lower(exchange_for) %I.gin_trgm_ops)', v_schema);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS listings_district_idx ON public.listings (district_slug) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS listings_category_created_idx ON public.listings (category_slug, created_at DESC) WHERE status = 'active';
