-- 0018: free-text district / neighbourhood for places that are not in the list. Idempotent.
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS district_custom TEXT;
DO $$ BEGIN
  ALTER TABLE public.listings ADD CONSTRAINT listings_district_custom_check
    CHECK (district_custom IS NULL OR (char_length(btrim(district_custom)) BETWEEN 2 AND 60));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT INSERT (district_custom) ON public.listings TO authenticated;
GRANT UPDATE (district_custom) ON public.listings TO authenticated;
