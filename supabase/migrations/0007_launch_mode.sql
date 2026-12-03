-- გაცვლა-გამოცვლა — launch mode: exchange & giveaway only.
-- Requires 0006_hardening.sql. Idempotent.
--
-- One settings row decides which listing types and categories exist and whether money
-- changes hands. The defaults launch the site with exchange (გაცვლა) and free (გაჩუქება)
-- listings only. Admins flip the switches at /admin; no deploy needed.
-- Existing listings of disabled types are kept, just hidden from everyone but their owner.

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  payments_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  enabled_listing_types public.listing_type[] NOT NULL DEFAULT '{exchange,free}',
  hidden_category_slugs TEXT[] NOT NULL DEFAULT '{services}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT platform_settings_has_types CHECK (cardinality(enabled_listing_types) > 0)
);
INSERT INTO public.platform_settings (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Platform settings are public" ON public.platform_settings;
CREATE POLICY "Platform settings are public" ON public.platform_settings FOR SELECT USING (TRUE);
REVOKE ALL ON public.platform_settings FROM anon, authenticated;
GRANT SELECT ON public.platform_settings TO anon, authenticated;
GRANT ALL ON public.platform_settings TO service_role;

-- Helpers -------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.payments_enabled()
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT COALESCE((SELECT payments_enabled FROM public.platform_settings WHERE id), FALSE);
$function$;

CREATE OR REPLACE FUNCTION public.listing_type_enabled(p_type public.listing_type)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT COALESCE((SELECT p_type = ANY (enabled_listing_types) FROM public.platform_settings WHERE id),
                  p_type IN ('exchange', 'free'));
$function$;

CREATE OR REPLACE FUNCTION public.category_enabled(p_slug TEXT)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT COALESCE((SELECT NOT (p_slug = ANY (hidden_category_slugs)) FROM public.platform_settings WHERE id),
                  p_slug <> 'services');
$function$;

REVOKE ALL ON FUNCTION public.payments_enabled() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listing_type_enabled(public.listing_type) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.category_enabled(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.payments_enabled() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.listing_type_enabled(public.listing_type) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.category_enabled(TEXT) TO anon, authenticated, service_role;

-- A listing that may be shown publicly right now.
CREATE OR REPLACE FUNCTION public.listing_publicly_visible(p_status public.listing_status, p_type public.listing_type, p_category TEXT)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT p_status = 'active' AND public.listing_type_enabled(p_type) AND public.category_enabled(p_category);
$function$;
REVOKE ALL ON FUNCTION public.listing_publicly_visible(public.listing_status, public.listing_type, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listing_publicly_visible(public.listing_status, public.listing_type, TEXT) TO anon, authenticated, service_role;

-- Listing policies (0006 conditions kept) -------------------------------------------------------

DROP POLICY IF EXISTS "active listings are public" ON public.listings;
CREATE POLICY "active listings are public" ON public.listings FOR SELECT
  USING (
    public.listing_publicly_visible(status, type, category_slug)
    OR owner_id = (SELECT auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "owners insert listings" ON public.listings;
CREATE POLICY "owners insert listings" ON public.listings FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND status IN ('draft', 'active')
    AND public.listing_type_enabled(type)
    AND public.category_enabled(category_slug)
    AND (public.payments_enabled() OR price_gel IS NULL)
  );

DROP POLICY IF EXISTS "owners update listings" ON public.listings;
CREATE POLICY "owners update listings" ON public.listings FOR UPDATE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND status IN ('draft', 'active', 'expired')
    AND NOT removed_by_admin
  )
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND public.listing_type_enabled(type)
    AND public.category_enabled(category_slug)
    AND (public.payments_enabled() OR price_gel IS NULL)
  );

DROP POLICY IF EXISTS "images follow listing visibility" ON public.listing_images;
CREATE POLICY "images follow listing visibility" ON public.listing_images FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id
      AND (public.listing_publicly_visible(l.status, l.type, l.category_slug)
           OR l.owner_id = (SELECT auth.uid()) OR public.is_admin())
  ));

-- Reactivating a listing of a disabled type would make it visible again: block it.
CREATE OR REPLACE FUNCTION public.set_listing_status(p_listing_id UUID, p_status public.listing_status)
RETURNS public.listing_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_listing public.listings%ROWTYPE;
BEGIN
  IF NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND OR v_listing.owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_listing.removed_by_admin THEN
    RAISE EXCEPTION 'Listing was removed by an administrator' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.market_orders o
    WHERE o.listing_id = p_listing_id AND o.status IN ('pending_payment', 'paid')
  ) THEN
    RAISE EXCEPTION 'Listing has an open order' USING ERRCODE = '22023';
  END IF;
  IF v_listing.status = p_status THEN
    RETURN p_status;
  END IF;
  IF NOT (
       (v_listing.status = 'active' AND p_status IN ('sold', 'removed'))
    OR (v_listing.status = 'sold' AND p_status = 'active')
    OR (v_listing.status IN ('expired', 'draft', 'removed') AND p_status = 'active')
    OR (v_listing.status IN ('expired', 'draft') AND p_status = 'removed')
  ) THEN
    RAISE EXCEPTION 'Status change not allowed' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'active' AND NOT (public.listing_type_enabled(v_listing.type) AND public.category_enabled(v_listing.category_slug)) THEN
    RAISE EXCEPTION 'Listing type or category is currently disabled' USING ERRCODE = '22023';
  END IF;

  UPDATE public.listings
  SET status = p_status,
      updated_at = NOW(),
      expires_at = CASE WHEN p_status = 'active' THEN NOW() + INTERVAL '60 days' ELSE expires_at END
  WHERE id = p_listing_id;
  RETURN p_status;
END;
$function$;

-- Orders: no new orders while payments are off. The BOG callback keeps working, so
-- an order that is already in flight can still settle.
CREATE OR REPLACE FUNCTION public.create_market_order(p_listing_id UUID, p_idempotency_key UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_buyer_id UUID := auth.uid();
  v_listing public.listings%ROWTYPE;
  v_order_id UUID;
BEGIN
  IF v_buyer_id IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.payments_enabled() THEN
    RAISE EXCEPTION 'Payments are disabled' USING ERRCODE = '22023';
  END IF;

  PERFORM public.release_expired_orders(p_listing_id);

  SELECT id INTO v_order_id FROM public.market_orders
  WHERE buyer_id = v_buyer_id AND listing_id = p_listing_id AND status = 'pending_payment'
  ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN RETURN v_order_id; END IF;

  IF (SELECT count(*) FROM public.market_orders
      WHERE buyer_id = v_buyer_id AND status = 'pending_payment' AND expires_at >= NOW()) >= 3 THEN
    RAISE EXCEPTION 'Too many open orders' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'active' FOR UPDATE;
  IF NOT FOUND OR v_listing.owner_id = v_buyer_id OR v_listing.type <> 'sell'
     OR v_listing.price_gel IS NULL OR v_listing.price_gel <= 0
     OR NOT public.listing_publicly_visible(v_listing.status, v_listing.type, v_listing.category_slug) THEN
    RAISE EXCEPTION 'Listing cannot be purchased' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_listing.owner_id AND p.is_suspended) THEN
    RAISE EXCEPTION 'Listing cannot be purchased' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.seller_payout_accounts WHERE user_id = v_listing.owner_id) THEN
    RAISE EXCEPTION 'Seller payout account is missing' USING ERRCODE = '22023';
  END IF;
  IF v_listing.category_slug <> 'services' THEN
    UPDATE public.listings SET status = 'reserved' WHERE id = p_listing_id;
  END IF;
  INSERT INTO public.market_orders (listing_id, buyer_id, seller_id, amount_gel, idempotency_key)
  VALUES (p_listing_id, v_buyer_id, v_listing.owner_id, v_listing.price_gel, p_idempotency_key)
  ON CONFLICT (buyer_id, idempotency_key) DO UPDATE SET idempotency_key = EXCLUDED.idempotency_key
  RETURNING id INTO v_order_id;
  RETURN v_order_id;
END;
$function$;

-- Conversations only about listings that are publicly visible.
CREATE OR REPLACE FUNCTION public.start_conversation(p_listing_id UUID, p_first_message TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_listing public.listings%ROWTYPE;
  v_conversation_id UUID;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  IF char_length(trim(COALESCE(p_first_message, ''))) NOT BETWEEN 1 AND 4000 THEN
    RAISE EXCEPTION 'Invalid message' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id;
  IF NOT FOUND OR v_listing.owner_id = v_user_id
     OR NOT public.listing_publicly_visible(v_listing.status, v_listing.type, v_listing.category_slug)
     OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_listing.owner_id AND p.is_suspended) THEN
    RAISE EXCEPTION 'Listing unavailable' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.conversations (listing_id, buyer_id, seller_id)
  VALUES (p_listing_id, v_user_id, v_listing.owner_id)
  ON CONFLICT (listing_id, buyer_id) DO UPDATE SET listing_id = EXCLUDED.listing_id
  RETURNING id INTO v_conversation_id;
  INSERT INTO public.messages (conversation_id, sender_id, body)
  VALUES (v_conversation_id, v_user_id, trim(p_first_message));
  RETURN v_conversation_id;
END;
$function$;

-- Admin switch -------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_update_platform_settings(
  p_payments_enabled BOOLEAN,
  p_enabled_listing_types public.listing_type[],
  p_hidden_category_slugs TEXT[]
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
  IF COALESCE(cardinality(p_enabled_listing_types), 0) = 0 THEN
    RAISE EXCEPTION 'At least one listing type must stay enabled' USING ERRCODE = '22023';
  END IF;
  IF p_payments_enabled AND NOT ('sell' = ANY (p_enabled_listing_types)) THEN
    RAISE EXCEPTION 'Payments need the sell listing type' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(COALESCE(p_hidden_category_slugs, '{}')) s
             WHERE NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.slug = s)) THEN
    RAISE EXCEPTION 'Unknown category' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.platform_settings (id, payments_enabled, enabled_listing_types, hidden_category_slugs, updated_at)
  VALUES (TRUE, p_payments_enabled, p_enabled_listing_types, COALESCE(p_hidden_category_slugs, '{}'), NOW())
  ON CONFLICT (id) DO UPDATE
  SET payments_enabled = EXCLUDED.payments_enabled,
      enabled_listing_types = EXCLUDED.enabled_listing_types,
      hidden_category_slugs = EXCLUDED.hidden_category_slugs,
      updated_at = NOW();
  RETURN TRUE;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_update_platform_settings(BOOLEAN, public.listing_type[], TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_platform_settings(BOOLEAN, public.listing_type[], TEXT[]) TO authenticated;
