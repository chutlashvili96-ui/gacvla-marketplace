-- 0029: a listing deleted by its owner leaves the account at once, stays in the database
-- for 30 days and is then erased by /api/cron/maintenance. Idempotent.
-- Requires 0028_listing_numbers.sql.

-- ---------------------------------------------------------------------------
-- 1. When the owner deleted it. Set by the database only, so it cannot be forged.
--    Removal by an administrator (moderation) is not an owner deletion.
-- ---------------------------------------------------------------------------
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.set_listing_removed_at()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  IF NEW.status = 'removed' AND NOT NEW.removed_by_admin THEN
    NEW.removed_at := COALESCE(CASE WHEN TG_OP = 'UPDATE' THEN OLD.removed_at END, now());
  ELSE
    NEW.removed_at := NULL;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_listing_removed_at() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS listings_set_removed_at ON public.listings;
CREATE TRIGGER listings_set_removed_at BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.set_listing_removed_at();

-- Listings deleted before this migration get their 30 days from today.
ALTER TABLE public.listings DISABLE TRIGGER listings_touch_updated_at;
UPDATE public.listings SET removed_at = now()
WHERE status = 'removed' AND NOT removed_by_admin AND removed_at IS NULL;
ALTER TABLE public.listings ENABLE TRIGGER listings_touch_updated_at;

-- ---------------------------------------------------------------------------
-- 2. Deleting is final for the owner (an administrator can still restore).
--    Same as 0007, without 'removed' -> 'active'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_listing_status(p_listing_id UUID, p_status public.listing_status)
RETURNS public.listing_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_listing public.listings%ROWTYPE;
BEGIN
  IF NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND OR v_listing.owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_listing.removed_by_admin THEN
    RAISE EXCEPTION 'Listing was removed by an administrator' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.market_orders o
    WHERE o.listing_id = p_listing_id AND o.status IN ('pending_payment', 'paid')
  ) THEN
    RAISE EXCEPTION 'Listing has an open order' USING ERRCODE = '22023';
  END IF;
  IF v_listing.status = p_status THEN
    RETURN p_status;
  END IF;
  IF NOT (
       (v_listing.status = 'active' AND p_status IN ('sold', 'removed'))
    OR (v_listing.status = 'sold' AND p_status IN ('active', 'removed'))
    OR (v_listing.status IN ('expired', 'draft') AND p_status IN ('active', 'removed'))
  ) THEN
    RAISE EXCEPTION 'Status change not allowed' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'active' AND NOT (public.listing_type_enabled(v_listing.type) AND public.category_enabled(v_listing.category_slug)) THEN
    RAISE EXCEPTION 'Listing type or category is currently disabled' USING ERRCODE = '22023';
  END IF;

  UPDATE public.listings
  SET status = p_status,
      updated_at = NOW(),
      expires_at = CASE WHEN p_status = 'active' THEN NOW() + INTERVAL '60 days' ELSE expires_at END
  WHERE id = p_listing_id;
  RETURN p_status;
END;
$function$;

-- ---------------------------------------------------------------------------
-- 3. No immediate hard delete of anything with a history. The wizard can still
--    undo a listing it has just created (no conversations, no reports).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.listing_has_history(p_listing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.conversations c WHERE c.listing_id = p_listing_id)
      OR EXISTS (SELECT 1 FROM public.reports r WHERE r.listing_id = p_listing_id);
$function$;
REVOKE ALL ON FUNCTION public.listing_has_history(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listing_has_history(UUID) TO authenticated;

DROP POLICY IF EXISTS "owners delete listings" ON public.listings;
CREATE POLICY "owners delete listings" ON public.listings FOR DELETE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND status NOT IN ('reserved', 'removed')
    AND NOT removed_by_admin
    AND NOT public.listing_has_history(id)
  );

-- ---------------------------------------------------------------------------
-- 4. The purge (service role only). Erasing a listing also erases its conversations
--    and deals, so listings with a completed deal (ratings), reports or orders are kept (hidden).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purgeable_listings(p_limit INTEGER DEFAULT 100)
RETURNS SETOF UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT l.id FROM public.listings l
  WHERE l.status = 'removed'
    AND NOT l.removed_by_admin
    AND l.removed_at < now() - INTERVAL '30 days'
    AND NOT EXISTS (SELECT 1 FROM public.reports r WHERE r.listing_id = l.id AND r.status <> 'dismissed')
    -- A completed deal keeps its ratings, and the right to rate it later.
    AND NOT EXISTS (SELECT 1 FROM public.deals d WHERE d.listing_id = l.id AND d.status = 'completed')
    AND NOT EXISTS (SELECT 1 FROM public.market_orders o WHERE o.listing_id = l.id)
  ORDER BY l.removed_at
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
$function$;

CREATE OR REPLACE FUNCTION public.purge_removed_listings(p_ids UUID[])
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE n INTEGER;
BEGIN
  DELETE FROM public.listings
  WHERE id = ANY (p_ids) AND id IN (SELECT public.purgeable_listings(500));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$function$;
REVOKE ALL ON FUNCTION public.purgeable_listings(INTEGER), public.purge_removed_listings(UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purgeable_listings(INTEGER), public.purge_removed_listings(UUID[]) TO service_role;
