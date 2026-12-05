-- 0015: estimated coordinates for listings without a pin. Idempotent.
-- Listings with no map pin get the centre of their district / city (flagged coords_estimated),
-- so they still show up in "near me" searches. The map pin the owner sets later replaces it.

ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS coords_estimated BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.place_centers (
  city_slug TEXT NOT NULL,
  district_slug TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (city_slug, district_slug)
);
ALTER TABLE public.place_centers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Place centers are public" ON public.place_centers;
CREATE POLICY "Place centers are public" ON public.place_centers FOR SELECT USING (true);
REVOKE ALL ON public.place_centers FROM anon, authenticated;
GRANT SELECT ON public.place_centers TO anon, authenticated;

INSERT INTO public.place_centers (city_slug, district_slug, lat, lng) VALUES
  ('tbilisi', '', 41.7151, 44.8271), ('batumi', '', 41.6168, 41.6367), ('kutaisi', '', 42.2679, 42.7000),
  ('rustavi', '', 41.5495, 45.0089), ('zugdidi', '', 42.5088, 41.8709), ('gori', '', 41.9842, 44.1158),
  ('poti', '', 42.1462, 41.6716), ('telavi', '', 41.9198, 45.4735), ('akhaltsikhe', '', 41.6392, 42.9822),
  ('mtskheta', '', 41.8454, 44.7208), ('ozurgeti', '', 41.9242, 42.0068), ('ambrolauri', '', 42.5201, 43.1602),
  ('tbilisi', 'vake', 41.7087, 44.7640), ('tbilisi', 'saburtalo', 41.7266, 44.7500),
  ('tbilisi', 'mtatsminda', 41.6937, 44.7918), ('tbilisi', 'didube', 41.7390, 44.7840),
  ('tbilisi', 'chughureti', 41.7208, 44.8125), ('tbilisi', 'nadzaladevi', 41.7480, 44.7780),
  ('tbilisi', 'gldani', 41.7970, 44.8120), ('tbilisi', 'isani', 41.6830, 44.8300),
  ('tbilisi', 'samgori', 41.7000, 44.8650), ('tbilisi', 'krtsanisi', 41.6750, 44.8150)
ON CONFLICT (city_slug, district_slug) DO UPDATE SET lat = EXCLUDED.lat, lng = EXCLUDED.lng;

GRANT UPDATE (coords_estimated) ON public.listings TO authenticated;

-- Replaces the 0014 trigger function: rounds pins, and fills / refreshes estimated coordinates.
CREATE OR REPLACE FUNCTION public.round_listing_coords() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = ''
AS $function$
DECLARE
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
BEGIN
  IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.lat IS DISTINCT FROM OLD.lat OR NEW.lng IS DISTINCT FROM OLD.lng) THEN
    NEW.lat := round(NEW.lat::numeric, 3)::double precision;
    NEW.lng := round(NEW.lng::numeric, 3)::double precision;
    -- A pin set by the owner is not an estimate (the backfill below sets the flag itself).
    IF current_setting('app.backfill', true) IS DISTINCT FROM 'on' THEN
      NEW.coords_estimated := FALSE;
    END IF;
  END IF;
  -- No pin (or the place changed while the point was only an estimate): use the district / city centre.
  IF (NEW.lat IS NULL OR NEW.lng IS NULL)
     OR (TG_OP = 'UPDATE' AND NEW.coords_estimated
         AND (NEW.city_slug IS DISTINCT FROM OLD.city_slug OR NEW.district_slug IS DISTINCT FROM OLD.district_slug)) THEN
    SELECT c.lat, c.lng INTO v_lat, v_lng FROM public.place_centers c
    WHERE c.city_slug = NEW.city_slug AND c.district_slug IN (COALESCE(NEW.district_slug, ''), '')
    ORDER BY c.district_slug DESC LIMIT 1;
    IF v_lat IS NOT NULL THEN
      NEW.lat := v_lat;
      NEW.lng := v_lng;
      NEW.coords_estimated := TRUE;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS listings_round_coords ON public.listings;
CREATE TRIGGER listings_round_coords BEFORE INSERT OR UPDATE OF lat, lng, city_slug, district_slug ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.round_listing_coords();

-- Existing listings without a pin.
DO $$ BEGIN
  PERFORM set_config('app.backfill', 'on', true);
  UPDATE public.listings SET lat = NULL, lng = NULL WHERE lat IS NULL;
  PERFORM set_config('app.backfill', 'off', true);
END $$;
