-- 0030: permanent deletion of listings by an administrator. Idempotent.
-- Requires 0029_purge_removed_listings.sql.
--
-- Deleting a listing also removes, by cascade, its photo records, favourites, conversations and messages,
-- exchange requests with their ratings, complaints and notifications. Listings with payment orders are
-- kept (market_orders is ON DELETE RESTRICT), so money history is never lost.

CREATE OR REPLACE FUNCTION public.admin_delete_listings(p_ids UUID[])
RETURNS TABLE (deleted_id UUID, kept_for_orders BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  l RECORD;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(cardinality(p_ids), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Choose between 1 and 100 listings' USING ERRCODE = '22023';
  END IF;

  FOR l IN SELECT id, listing_no, title, owner_id FROM public.listings WHERE id = ANY (p_ids) FOR UPDATE LOOP
    IF EXISTS (SELECT 1 FROM public.market_orders o WHERE o.listing_id = l.id) THEN
      deleted_id := l.id;
      kept_for_orders := TRUE;
    ELSE
      DELETE FROM public.listings WHERE id = l.id;
      PERFORM public._audit('delete_listing', 'listing', l.id,
                            format('№%s, owner %s: %s', l.listing_no, l.owner_id, l.title));
      deleted_id := l.id;
      kept_for_orders := FALSE;
    END IF;
    RETURN NEXT;
  END LOOP;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_delete_listings(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_listings(UUID[]) TO authenticated;

-- The older photo policy requires the listing row to exist. Photo files are removed after the row,
-- so admins need a policy that does not depend on it.
DROP POLICY IF EXISTS "Admins delete any listing photo" ON storage.objects;
CREATE POLICY "Admins delete any listing photo" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'listing-images' AND public.is_admin());
