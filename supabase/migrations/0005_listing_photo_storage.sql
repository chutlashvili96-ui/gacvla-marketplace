-- Public listing photos; writes are restricted to the listing owner or an admin.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('listing-images', 'listing-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public listing photos are readable" ON storage.objects;
CREATE POLICY "Public listing photos are readable" ON storage.objects FOR SELECT
  USING (bucket_id = 'listing-images');

DROP POLICY IF EXISTS "Listing owners and admins upload photos" ON storage.objects;
CREATE POLICY "Listing owners and admins upload photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images'
    AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1]
        AND (l.owner_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Listing owners and admins update photos" ON storage.objects;
CREATE POLICY "Listing owners and admins update photos" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1]
        AND (l.owner_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    bucket_id = 'listing-images'
    AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1]
        AND (l.owner_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Listing owners and admins delete photos" ON storage.objects;
CREATE POLICY "Listing owners and admins delete photos" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1]
        AND (l.owner_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Owners and admins manage listing image rows" ON public.listing_images;
CREATE POLICY "Owners and admins manage listing image rows" ON public.listing_images FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id AND (l.owner_id = auth.uid() OR public.is_admin())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id AND (l.owner_id = auth.uid() OR public.is_admin())
  ));
