-- 0028: every listing gets a permanent number, plus the admin listing register. Idempotent.
-- Requires 0027_hide_suspended_listings.sql.

-- ---------------------------------------------------------------------------
-- 1. Listing number. Existing listings are numbered from 1001 in order of creation.
--    GENERATED ALWAYS: neither users nor admins can choose or change a number.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'listings' AND column_name = 'listing_no'
  ) THEN
    LOCK TABLE public.listings IN ACCESS EXCLUSIVE MODE;
    ALTER TABLE public.listings ADD COLUMN listing_no BIGINT;

    -- Numbering is not an edit: keep updated_at as it was.
    ALTER TABLE public.listings DISABLE TRIGGER listings_touch_updated_at;
    UPDATE public.listings l SET listing_no = n.no
    FROM (SELECT id, 1000 + row_number() OVER (ORDER BY created_at, id) AS no FROM public.listings) n
    WHERE n.id = l.id;
    ALTER TABLE public.listings ENABLE TRIGGER listings_touch_updated_at;

    ALTER TABLE public.listings ALTER COLUMN listing_no SET NOT NULL;
    ALTER TABLE public.listings ALTER COLUMN listing_no ADD GENERATED ALWAYS AS IDENTITY (START WITH 1001);
    PERFORM setval(
      pg_get_serial_sequence('public.listings', 'listing_no'),
      GREATEST(COALESCE((SELECT max(listing_no) FROM public.listings), 1000), 1000) + 1,
      false
    );
  END IF;
END;
$$;
CREATE UNIQUE INDEX IF NOT EXISTS listings_listing_no_key ON public.listings (listing_no);

-- ---------------------------------------------------------------------------
-- 2. Admin register: all listings with their owners. Every filter is optional.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_list_listings(
  p_filters JSONB DEFAULT '{}'::JSONB,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  listing_no BIGINT,
  title TEXT,
  type TEXT,
  status TEXT,
  removed_by_admin BOOLEAN,
  category_slug TEXT,
  city_slug TEXT,
  district_slug TEXT,
  district_custom TEXT,
  condition TEXT,
  price_gel INTEGER,
  views INTEGER,
  photo_count BIGINT,
  created_at TIMESTAMPTZ,
  owner_id UUID,
  owner_name TEXT,
  owner_email TEXT,
  owner_phone TEXT,
  owner_suspended BOOLEAN,
  total_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
#variable_conflict use_column
DECLARE
  f JSONB := COALESCE(p_filters, '{}'::JSONB);
  v_q TEXT := lower(NULLIF(btrim(f ->> 'q'), ''));
  v_owner TEXT := lower(NULLIF(btrim(f ->> 'owner'), ''));
  v_sort TEXT := COALESCE(NULLIF(f ->> 'sort', ''), 'new');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH rows AS (
    SELECT l.id, l.listing_no, l.title, l.type::TEXT AS type, l.status::TEXT AS status, l.removed_by_admin,
           l.category_slug, l.city_slug, l.district_slug, l.district_custom, l.condition::TEXT AS condition,
           l.price_gel, l.views,
           (SELECT count(*) FROM public.listing_images i WHERE i.listing_id = l.id) AS photo_count,
           l.created_at, l.owner_id, p.full_name AS owner_name,
           COALESCE(p.email, u.email)::TEXT AS owner_email,
           COALESCE(NULLIF(p.phone, ''), NULLIF(u.phone, ''))::TEXT AS owner_phone,
           p.is_suspended AS owner_suspended
    FROM public.listings l
    JOIN public.profiles p ON p.id = l.owner_id
    LEFT JOIN auth.users u ON u.id = l.owner_id
    WHERE (NULLIF(f ->> 'number', '') IS NULL OR l.listing_no = (f ->> 'number')::BIGINT)
      AND (NULLIF(f ->> 'owner_id', '') IS NULL OR l.owner_id = (f ->> 'owner_id')::UUID)
      AND (v_q IS NULL OR strpos(lower(l.title || ' ' || l.description || ' ' || COALESCE(l.exchange_for, '')), v_q) > 0)
      AND (NULLIF(f ->> 'type', '') IS NULL OR l.type::TEXT = f ->> 'type')
      AND (NULLIF(f ->> 'status', '') IS NULL OR l.status::TEXT = f ->> 'status')
      AND (NULLIF(f ->> 'category', '') IS NULL OR l.category_slug = f ->> 'category')
      AND (NULLIF(f ->> 'city', '') IS NULL OR l.city_slug = f ->> 'city')
      AND (NULLIF(f ->> 'district', '') IS NULL OR l.district_slug = f ->> 'district')
      AND (NULLIF(f ->> 'condition', '') IS NULL OR l.condition::TEXT = f ->> 'condition')
      AND (NULLIF(f ->> 'min_price', '') IS NULL OR l.price_gel >= (f ->> 'min_price')::NUMERIC)
      AND (NULLIF(f ->> 'max_price', '') IS NULL OR l.price_gel <= (f ->> 'max_price')::NUMERIC)
      -- Dates are whole days in Georgian time, both ends included.
      AND (NULLIF(f ->> 'from', '') IS NULL OR l.created_at >= ((f ->> 'from')::DATE)::TIMESTAMP AT TIME ZONE 'Asia/Tbilisi')
      AND (NULLIF(f ->> 'to', '') IS NULL OR l.created_at < ((f ->> 'to')::DATE + 1)::TIMESTAMP AT TIME ZONE 'Asia/Tbilisi')
  )
  SELECT r.*, count(*) OVER () AS total_count
  FROM rows r
  WHERE (v_owner IS NULL
         OR strpos(lower(concat_ws(' ', r.owner_name, r.owner_email, r.owner_phone)), v_owner) > 0)
    AND (NULLIF(f ->> 'photos', '') IS NULL OR (r.photo_count > 0) = (f ->> 'photos' = 'yes'))
    AND (NULLIF(f ->> 'flag', '') IS NULL
         OR (f ->> 'flag' = 'removed_by_admin' AND r.removed_by_admin)
         OR (f ->> 'flag' = 'owner_suspended' AND r.owner_suspended))
  ORDER BY
    CASE WHEN v_sort = 'old' THEN r.listing_no END ASC,
    CASE WHEN v_sort = 'views' THEN r.views END DESC,
    CASE WHEN v_sort = 'price_asc' THEN r.price_gel END ASC NULLS LAST,
    CASE WHEN v_sort = 'price_desc' THEN r.price_gel END DESC NULLS LAST,
    r.listing_no DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_list_listings(JSONB, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_listings(JSONB, INTEGER, INTEGER) TO authenticated;
