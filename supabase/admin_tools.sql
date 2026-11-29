-- Admin tools: profile list/detail/edit, password reset support, and moderation.
-- Run in Supabase SQL Editor after 0001_profiles_and_auth.sql.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Keep signup-provided contact phone in profiles; auth phone remains separate.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, email, phone, city)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'username'), ''), NEW.id::TEXT),
    LEFT(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1)), 60),
    NEW.email,
    NULLIF(TRIM(COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'phone', ''), NEW.phone)), ''),
    COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'city', ''), 'თბილისი')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

-- Return no Auth secrets; only profile/contact and account activity metadata.
DROP FUNCTION IF EXISTS public.admin_list_profiles();
CREATE FUNCTION public.admin_list_profiles()
RETURNS TABLE (
  id UUID,
  email TEXT,
  phone TEXT,
  full_name TEXT,
  city TEXT,
  role TEXT,
  is_suspended BOOLEAN,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, COALESCE(p.email, u.email), COALESCE(NULLIF(p.phone, ''), NULLIF(u.phone, '')),
         p.full_name, p.city, p.role, p.is_suspended, p.created_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  ORDER BY p.created_at DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_user_details(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  email TEXT,
  phone TEXT,
  full_name TEXT,
  city TEXT,
  district TEXT,
  bio TEXT,
  role TEXT,
  is_suspended BOOLEAN,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, COALESCE(p.email, u.email), COALESCE(NULLIF(p.phone, ''), NULLIF(u.phone, '')),
         p.full_name, p.city, p.district, p.bio, p.role, p.is_suspended,
         p.created_at, u.last_sign_in_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE p.id = p_user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_profile(
  p_user_id UUID,
  p_full_name TEXT,
  p_phone TEXT,
  p_city TEXT,
  p_district TEXT,
  p_bio TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(COALESCE(p_full_name, ''))) NOT BETWEEN 2 AND 60
     OR char_length(COALESCE(p_phone, '')) > 32
     OR char_length(COALESCE(p_city, '')) > 80
     OR char_length(COALESCE(p_district, '')) > 80
     OR char_length(COALESCE(p_bio, '')) > 500 THEN
    RAISE EXCEPTION 'Invalid profile fields' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles
  SET full_name = trim(p_full_name),
      phone = NULLIF(trim(COALESCE(p_phone, '')), ''),
      city = COALESCE(NULLIF(trim(COALESCE(p_city, '')), ''), 'თბილისი'),
      district = NULLIF(trim(COALESCE(p_district, '')), ''),
      bio = NULLIF(trim(COALESCE(p_bio, '')), '')
  WHERE id = p_user_id AND role = 'user';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found or is an administrator' USING ERRCODE = 'P0002';
  END IF;
  RETURN TRUE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_suspended(
  p_user_id UUID,
  p_is_suspended BOOLEAN
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF p_user_id = auth.uid() AND p_is_suspended THEN
    RAISE EXCEPTION 'Cannot suspend your own account' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles
  SET is_suspended = p_is_suspended
  WHERE id = p_user_id AND role = 'user';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found or is an administrator' USING ERRCODE = 'P0002';
  END IF;
  RETURN TRUE;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_profiles() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_user_details(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_profile(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_user_suspended(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_details(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_suspended(UUID, BOOLEAN) TO authenticated;
