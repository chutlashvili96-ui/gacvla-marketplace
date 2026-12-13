-- 0027: listings of a suspended user are no longer public (audit 4, A2). Idempotent.
-- Requires 0007_launch_mode.sql. Nothing is deleted or changed: restoring the account makes them visible again.
-- search_listings() and listings_nearby() are SECURITY INVOKER, so these policies cover them.
-- Unchanged on purpose: owners, admins and people who already have a chat or exchange about a listing still see it.

-- SECURITY DEFINER because visitors may not read other people's profiles rows.
CREATE OR REPLACE FUNCTION public.is_suspended_user(p_user_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_user_id AND p.is_suspended);
$function$;
REVOKE ALL ON FUNCTION public.is_suspended_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_suspended_user(UUID) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "active listings are public" ON public.listings;
CREATE POLICY "active listings are public" ON public.listings FOR SELECT
  USING (
    (public.listing_publicly_visible(status, type, category_slug) AND NOT public.is_suspended_user(owner_id))
    OR owner_id = (SELECT auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "images follow listing visibility" ON public.listing_images;
CREATE POLICY "images follow listing visibility" ON public.listing_images FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id
      AND ((public.listing_publicly_visible(l.status, l.type, l.category_slug) AND NOT public.is_suspended_user(l.owner_id))
           OR l.owner_id = (SELECT auth.uid()) OR public.is_admin())
  ));
