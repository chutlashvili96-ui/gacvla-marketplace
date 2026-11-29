-- Admin tools for the first moderation step: list profiles and suspend/restore users.
-- Run in Supabase SQL Editor after 0001_profiles_and_auth.sql.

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

CREATE OR REPLACE FUNCTION public.admin_list_profiles()
RETURNS TABLE (
  id UUID,
  email TEXT,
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
  SELECT p.id, p.email, p.full_name, p.city, p.role, p.is_suspended, p.created_at
  FROM public.profiles p
  ORDER BY p.created_at DESC
  LIMIT 500;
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
REVOKE ALL ON FUNCTION public.admin_set_user_suspended(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_suspended(UUID, BOOLEAN) TO authenticated;
