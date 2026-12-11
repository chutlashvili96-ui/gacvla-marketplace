-- Privilege hardening from the audit. Idempotent. RUN ONLY AFTER the code that uses ai_*_for (0025) is deployed,
-- because it closes the old AI quota functions to anon/authenticated.
-- Deliberately NOT done: blanket revokes of INSERT/UPDATE on tables for authenticated (a table-level REVOKE also removes
-- column grants that the app relies on), and changes to default privileges. RLS stays the main guard.

-- 1) AI quota functions: server (service_role) only.
REVOKE ALL ON FUNCTION public.ai_take_quota(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_refund_quota(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_chat_take_quota(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ai_chat_refund_quota(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_chat_take_quota(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.ai_chat_refund_quota(TEXT) TO service_role;

-- 2) Trigger functions are never called directly; privileges are checked when a trigger is created, not when it fires.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prorettype = 'pg_catalog.trigger'::regtype
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

-- 3) Table privileges nobody needs.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
-- Signed-out visitors never write to these (RLS already blocks it; this removes the second line of exposure).
REVOKE INSERT, UPDATE, DELETE ON
  public.categories, public.cities, public.districts, public.regions,
  public.favorites, public.listing_images, public.listings, public.seller_payout_accounts, public.messages
  FROM anon;
-- Reference data is edited by admins through SECURITY DEFINER functions or service_role only.
REVOKE INSERT, UPDATE, DELETE ON public.categories, public.cities, public.districts, public.regions FROM authenticated;

-- 4) Duplicate index (identical to listings_feed_idx).
DROP INDEX IF EXISTS public.listings_status_created_idx;
