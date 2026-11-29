-- Let admins inspect and edit any listing from the read-only user cabinet view.
-- Requires supabase/admin_tools.sql to define public.is_admin().

DROP POLICY IF EXISTS "active listings are public" ON public.listings;
CREATE POLICY "active listings are public" ON public.listings FOR SELECT
  USING (status = 'active' OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "admins update listings" ON public.listings;
CREATE POLICY "admins update listings" ON public.listings FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "images follow listing visibility" ON public.listing_images;
CREATE POLICY "images follow listing visibility" ON public.listing_images FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id
      AND (l.status = 'active' OR l.owner_id = auth.uid() OR public.is_admin())
  ));
