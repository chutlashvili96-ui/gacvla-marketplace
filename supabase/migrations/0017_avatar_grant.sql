-- 0017: make sure users may update their own avatar_url (older databases may lack the column grant). Idempotent.
GRANT UPDATE (avatar_url) ON public.profiles TO authenticated;
