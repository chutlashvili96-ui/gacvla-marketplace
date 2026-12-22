-- 0033: audit stage 5, finding B5. Idempotent.
-- A page view only changes listings.views, but the touch trigger also refreshed updated_at,
-- and listings expire by updated_at. A listing somebody keeps opening therefore never expired.
-- Now an update that changes nothing except views (and updated_at itself) keeps the old updated_at.
CREATE OR REPLACE FUNCTION public.touch_listing_updated_at() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  IF (to_jsonb(NEW) - 'views' - 'updated_at') = (to_jsonb(OLD) - 'views' - 'updated_at') THEN
    NEW.updated_at := OLD.updated_at;
  ELSE
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$function$;
