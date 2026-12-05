-- 0014: listing coordinates and "near me" search. Idempotent.
-- Coordinates are rounded to 3 decimals (~100 m) by a trigger, so an exact address is never stored.

ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
DO $$ BEGIN
  ALTER TABLE public.listings ADD CONSTRAINT listings_coords_check CHECK (
    (lat IS NULL AND lng IS NULL)
    OR (lat IS NOT NULL AND lng IS NOT NULL AND lat BETWEEN 40.9 AND 43.7 AND lng BETWEEN 39.9 AND 46.8)
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS listings_coords_idx ON public.listings (lat, lng) WHERE lat IS NOT NULL AND status = 'active';

GRANT INSERT (lat, lng) ON public.listings TO authenticated;
GRANT UPDATE (lat, lng) ON public.listings TO authenticated;

CREATE OR REPLACE FUNCTION public.round_listing_coords() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL THEN
    NEW.lat := round(NEW.lat::numeric, 3)::double precision;
    NEW.lng := round(NEW.lng::numeric, 3)::double precision;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS listings_round_coords ON public.listings;
CREATE TRIGGER listings_round_coords BEFORE INSERT OR UPDATE OF lat, lng ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.round_listing_coords();

-- Active listings within p_radius_km of a point, nearest first. Runs with the caller's rights (RLS applies).
CREATE OR REPLACE FUNCTION public.listings_nearby(p_lat DOUBLE PRECISION, p_lng DOUBLE PRECISION, p_radius_km DOUBLE PRECISION, p_limit INTEGER DEFAULT 60)
RETURNS TABLE (id UUID, distance_km DOUBLE PRECISION)
LANGUAGE SQL STABLE SET search_path = ''
AS $function$
  SELECT id, distance_km FROM (
    SELECT l.id,
           2 * 6371 * asin(sqrt(
             power(sin(radians(l.lat - p_lat) / 2), 2) +
             cos(radians(p_lat)) * cos(radians(l.lat)) * power(sin(radians(l.lng - p_lng) / 2), 2)
           )) AS distance_km
    FROM public.listings l
    WHERE l.status = 'active' AND NOT l.removed_by_admin AND l.lat IS NOT NULL
      AND l.lat BETWEEN p_lat - (LEAST(p_radius_km, 200) / 111.0) AND p_lat + (LEAST(p_radius_km, 200) / 111.0)
      AND l.lng BETWEEN p_lng - (LEAST(p_radius_km, 200) / (111.0 * GREATEST(cos(radians(p_lat)), 0.2)))
                    AND p_lng + (LEAST(p_radius_km, 200) / (111.0 * GREATEST(cos(radians(p_lat)), 0.2)))
  ) q
  WHERE distance_km <= LEAST(p_radius_km, 200)
  ORDER BY distance_km
  LIMIT LEAST(GREATEST(p_limit, 1), 100);
$function$;
REVOKE ALL ON FUNCTION public.listings_nearby(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listings_nearby(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, INTEGER) TO anon, authenticated;
