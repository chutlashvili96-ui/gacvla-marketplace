-- 0008: contact form, public seller profile, safe view counter access.
-- Idempotent: safe to run more than once.

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email TEXT NOT NULL CHECK (char_length(email) BETWEEN 5 AND 200),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  handled BOOLEAN NOT NULL DEFAULT FALSE
);
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can send a contact message" ON public.contact_messages;
CREATE POLICY "Anyone can send a contact message" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (handled = FALSE AND (user_id IS NULL OR user_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS "Admins read contact messages" ON public.contact_messages;
CREATE POLICY "Admins read contact messages" ON public.contact_messages
  FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins update contact messages" ON public.contact_messages;
CREATE POLICY "Admins update contact messages" ON public.contact_messages
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

REVOKE ALL ON public.contact_messages FROM anon, authenticated;
GRANT INSERT (user_id, name, email, message) ON public.contact_messages TO anon, authenticated;
GRANT SELECT ON public.contact_messages TO authenticated;
GRANT UPDATE (handled) ON public.contact_messages TO authenticated;

-- Public seller profile: only non-sensitive fields, and never for suspended accounts.
CREATE OR REPLACE FUNCTION public.get_public_profile(p_user_id UUID)
RETURNS TABLE (id UUID, full_name TEXT, bio TEXT, city TEXT, member_since TIMESTAMPTZ, active_listings BIGINT)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p.id, p.full_name, p.bio, p.city, p.created_at,
         (SELECT count(*) FROM public.listings l WHERE l.owner_id = p.id AND l.status = 'active' AND NOT l.removed_by_admin)
  FROM public.profiles p
  WHERE p.id = p_user_id AND NOT COALESCE(p.is_suspended, FALSE);
$function$;
REVOKE ALL ON FUNCTION public.get_public_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(UUID) TO anon, authenticated;

-- Profile text limits.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_bio_length') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_bio_length CHECK (bio IS NULL OR char_length(bio) <= 500) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_full_name_length') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_full_name_length CHECK (full_name IS NULL OR char_length(full_name) <= 100) NOT VALID;
  END IF;
END $$;
