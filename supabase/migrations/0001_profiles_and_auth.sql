-- გაცვლა-გამოცვლა — profiles for Supabase Auth
--
-- Based on supabase/schema.sql from the original repository, with two fixes:
--   1. username is no longer filled with the user's e-mail address
--      (it was unique and could end up public). It is now optional.
--   2. rating no longer defaults to 5.0 for users nobody has rated.
--
-- Safe to run on a database that already has the original schema:
-- every statement is idempotent and existing rows are kept.

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT,
  avatar_url TEXT,
  city TEXT NOT NULL DEFAULT 'თბილისი',
  district TEXT,
  bio TEXT,
  rating NUMERIC(2,1),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrades for databases created with the original schema.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ALTER COLUMN username DROP NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN rating DROP NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN rating DROP DEFAULT;
UPDATE public.profiles SET username = NULL WHERE username = email;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_unique
  ON public.profiles (email)
  WHERE email IS NOT NULL;

-- Create a profile whenever Supabase Auth creates a user.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, city)
  VALUES (
    NEW.id,
    LEFT(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1)), 60),
    NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'city', ''), 'თბილისი')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Row Level Security: each user can read and edit only their own row.
-- role and is_suspended can only be changed by an administrator
-- (service role / SQL editor), never from the browser.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles readable" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

REVOKE ALL ON public.profiles FROM anon;
REVOKE INSERT, DELETE, UPDATE ON public.profiles FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, city, district, bio, avatar_url) ON public.profiles TO authenticated;
