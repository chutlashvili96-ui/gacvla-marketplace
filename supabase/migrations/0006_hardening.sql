-- გაცვლა-გამოცვლა — security and payment hardening.
-- Requires 0001–0005 and supabase/admin_tools.sql. Idempotent: safe to run more than once.
--
-- 1. Owners may edit listing content only; status changes go through set_listing_status().
-- 2. Suspended accounts are blocked in the database, not only in the app.
-- 3. Unpaid orders expire, so an abandoned checkout no longer locks a listing forever.
-- 4. BOG payment callbacks are applied atomically by apply_bog_payment_status().
-- 5. At most 6 photos per listing; a safe view counter.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND NOT p.is_suspended
  );
$function$;
REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO anon, authenticated;

-- RLS policies that mention is_admin() are also evaluated for anonymous visitors.
-- Without EXECUTE, such a query fails with "permission denied for function is_admin"
-- instead of simply returning FALSE.
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon;

-- ---------------------------------------------------------------------------
-- 1. Listings: content edits only, status through functions
-- ---------------------------------------------------------------------------

ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS removed_by_admin BOOLEAN NOT NULL DEFAULT FALSE;

REVOKE INSERT, UPDATE ON public.listings FROM authenticated;
GRANT INSERT (owner_id, type, status, category_slug, title, description, price_gel, price_unit,
              negotiable, exchange_for, condition, city_slug, district_slug)
  ON public.listings TO authenticated;
GRANT UPDATE (type, category_slug, title, description, price_gel, price_unit, negotiable,
              exchange_for, condition, city_slug, district_slug, updated_at)
  ON public.listings TO authenticated;

DROP POLICY IF EXISTS "owners insert listings" ON public.listings;
CREATE POLICY "owners insert listings" ON public.listings FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND status IN ('draft', 'active')
  );

DROP POLICY IF EXISTS "owners update listings" ON public.listings;
CREATE POLICY "owners update listings" ON public.listings FOR UPDATE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND status IN ('draft', 'active', 'expired')
    AND NOT removed_by_admin
  )
  WITH CHECK (owner_id = (SELECT auth.uid()) AND public.is_active_user());

DROP POLICY IF EXISTS "admins update listings" ON public.listings;
CREATE POLICY "admins update listings" ON public.listings FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "owners delete listings" ON public.listings;
CREATE POLICY "owners delete listings" ON public.listings FOR DELETE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND status <> 'reserved'
  );

-- Owner status changes. Allowed: active → sold/removed, sold → active,
-- expired/draft/removed → active, expired/draft → removed.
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

  UPDATE public.listings
  SET status = p_status,
      updated_at = NOW(),
      expires_at = CASE WHEN p_status = 'active' THEN NOW() + INTERVAL '60 days' ELSE expires_at END
  WHERE id = p_listing_id;
  RETURN p_status;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_listing_status(UUID, public.listing_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_listing_status(UUID, public.listing_status) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_listing_status(p_listing_id UUID, p_status public.listing_status)
RETURNS public.listing_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF p_status = 'reserved' THEN
    RAISE EXCEPTION 'Reserved is set by orders only' USING ERRCODE = '22023';
  END IF;
  UPDATE public.listings
  SET status = p_status,
      removed_by_admin = (p_status = 'removed'),
      updated_at = NOW(),
      expires_at = CASE WHEN p_status = 'active' AND expires_at < NOW() THEN NOW() + INTERVAL '60 days' ELSE expires_at END
  WHERE id = p_listing_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;
  RETURN p_status;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_set_listing_status(UUID, public.listing_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_listing_status(UUID, public.listing_status) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Suspension enforced on every write
-- ---------------------------------------------------------------------------

-- Listing photo rows: replace the overlapping 0002/0005 policies with explicit ones.
DROP POLICY IF EXISTS "owners manage images" ON public.listing_images;
DROP POLICY IF EXISTS "Owners and admins manage listing image rows" ON public.listing_images;
DROP POLICY IF EXISTS "Owners and admins insert listing image rows" ON public.listing_images;
DROP POLICY IF EXISTS "Owners and admins update listing image rows" ON public.listing_images;
DROP POLICY IF EXISTS "Owners and admins delete listing image rows" ON public.listing_images;

CREATE POLICY "Owners and admins insert listing image rows" ON public.listing_images FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR (public.is_active_user() AND EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id AND l.owner_id = (SELECT auth.uid())
      AND l.status IN ('draft', 'active', 'expired') AND NOT l.removed_by_admin
  )));
CREATE POLICY "Owners and admins update listing image rows" ON public.listing_images FOR UPDATE TO authenticated
  USING (public.is_admin() OR (public.is_active_user() AND EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id AND l.owner_id = (SELECT auth.uid())
      AND l.status IN ('draft', 'active', 'expired') AND NOT l.removed_by_admin
  )))
  WITH CHECK (public.is_admin() OR (public.is_active_user() AND EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id AND l.owner_id = (SELECT auth.uid())
  )));
CREATE POLICY "Owners and admins delete listing image rows" ON public.listing_images FOR DELETE TO authenticated
  USING (public.is_admin() OR (public.is_active_user() AND EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_id AND l.owner_id = (SELECT auth.uid())
  )));

-- Storage objects for listing photos.
DROP POLICY IF EXISTS "Listing owners and admins upload photos" ON storage.objects;
CREATE POLICY "Listing owners and admins upload photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images'
    AND (public.is_admin() OR (public.is_active_user() AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1]
        AND l.owner_id = (SELECT auth.uid())
        AND l.status IN ('draft', 'active', 'expired') AND NOT l.removed_by_admin
    )))
  );

DROP POLICY IF EXISTS "Listing owners and admins update photos" ON storage.objects;
CREATE POLICY "Listing owners and admins update photos" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND (public.is_admin() OR (public.is_active_user() AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1] AND l.owner_id = (SELECT auth.uid())
    )))
  )
  WITH CHECK (
    bucket_id = 'listing-images'
    AND (public.is_admin() OR (public.is_active_user() AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1] AND l.owner_id = (SELECT auth.uid())
    )))
  );

DROP POLICY IF EXISTS "Listing owners and admins delete photos" ON storage.objects;
CREATE POLICY "Listing owners and admins delete photos" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND (public.is_admin() OR (public.is_active_user() AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id::text = (storage.foldername(name))[1] AND l.owner_id = (SELECT auth.uid())
    )))
  );

-- Favorites: read own; write own only while active.
DROP POLICY IF EXISTS "own favorites" ON public.favorites;
DROP POLICY IF EXISTS "Users read own favorites" ON public.favorites;
DROP POLICY IF EXISTS "Active users add favorites" ON public.favorites;
DROP POLICY IF EXISTS "Users remove own favorites" ON public.favorites;
CREATE POLICY "Users read own favorites" ON public.favorites FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Active users add favorites" ON public.favorites FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.is_active_user());
CREATE POLICY "Users remove own favorites" ON public.favorites FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
REVOKE UPDATE ON public.favorites FROM authenticated;

-- Messages.
DROP POLICY IF EXISTS "Participants send messages" ON public.messages;
CREATE POLICY "Participants send messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id AND (c.buyer_id = (SELECT auth.uid()) OR c.seller_id = (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Recipient marks messages read" ON public.messages;
CREATE POLICY "Recipient marks messages read" ON public.messages FOR UPDATE TO authenticated
  USING (
    public.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND ((c.buyer_id = (SELECT auth.uid()) AND sender_id = c.seller_id)
          OR (c.seller_id = (SELECT auth.uid()) AND sender_id = c.buyer_id))
    )
  )
  WITH CHECK (read_at IS NOT NULL);

-- Payout accounts.
DROP POLICY IF EXISTS "Users manage own payout account" ON public.seller_payout_accounts;
DROP POLICY IF EXISTS "Users read own payout account" ON public.seller_payout_accounts;
DROP POLICY IF EXISTS "Active users write own payout account" ON public.seller_payout_accounts;
DROP POLICY IF EXISTS "Active users update own payout account" ON public.seller_payout_accounts;
DROP POLICY IF EXISTS "Users delete own payout account" ON public.seller_payout_accounts;
CREATE POLICY "Users read own payout account" ON public.seller_payout_accounts FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Active users write own payout account" ON public.seller_payout_accounts FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.is_active_user());
CREATE POLICY "Active users update own payout account" ON public.seller_payout_accounts FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND public.is_active_user())
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users delete own payout account" ON public.seller_payout_accounts FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Orders expire
-- ---------------------------------------------------------------------------

ALTER TABLE public.market_orders ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE public.market_orders ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE public.market_orders SET expires_at = created_at + INTERVAL '40 minutes' WHERE expires_at IS NULL;
-- 40 minutes = BOG order lifetime (ttl 30, set in lib/payments/bog.ts) plus a safety margin.
ALTER TABLE public.market_orders ALTER COLUMN expires_at SET DEFAULT NOW() + INTERVAL '40 minutes';
ALTER TABLE public.market_orders ALTER COLUMN expires_at SET NOT NULL;

ALTER TABLE public.market_orders DROP CONSTRAINT IF EXISTS market_orders_status_check;
ALTER TABLE public.market_orders ADD CONSTRAINT market_orders_status_check
  CHECK (status IN ('pending_payment', 'paid', 'completed', 'cancelled', 'refunded', 'payment_failed', 'expired'));

CREATE INDEX IF NOT EXISTS market_orders_pending_expiry_idx
  ON public.market_orders (expires_at) WHERE status = 'pending_payment';

-- Expire unpaid orders (all, or one listing's) and free their listings.
CREATE OR REPLACE FUNCTION public.release_expired_orders(p_listing_id UUID DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_listing_ids UUID[];
  v_count INTEGER;
BEGIN
  WITH expired AS (
    UPDATE public.market_orders
    SET status = 'expired'
    WHERE status = 'pending_payment'
      AND expires_at < NOW()
      AND (p_listing_id IS NULL OR listing_id = p_listing_id)
    RETURNING listing_id
  )
  SELECT COALESCE(array_agg(DISTINCT listing_id), '{}'), count(*) INTO v_listing_ids, v_count FROM expired;

  UPDATE public.listings l
  SET status = 'active'
  WHERE l.id = ANY (v_listing_ids)
    AND l.status = 'reserved'
    AND NOT EXISTS (
      SELECT 1 FROM public.market_orders o
      WHERE o.listing_id = l.id AND o.status IN ('pending_payment', 'paid')
    );
  RETURN v_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.release_expired_orders(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_orders(UUID) TO service_role;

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
     OR v_listing.price_gel IS NULL OR v_listing.price_gel <= 0 THEN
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
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'active';
  IF NOT FOUND OR v_listing.owner_id = v_user_id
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

CREATE OR REPLACE FUNCTION public.complete_market_order(p_order_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.market_orders SET status = 'completed', completed_at = NOW()
  WHERE id = p_order_id AND buyer_id = auth.uid() AND status = 'paid';
  IF NOT FOUND THEN RAISE EXCEPTION 'Order cannot be completed' USING ERRCODE = '22023'; END IF;
  RETURN TRUE;
END;
$function$;

REVOKE ALL ON FUNCTION public.start_conversation(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_market_order(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.complete_market_order(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_conversation(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_market_order(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_market_order(UUID) TO authenticated;

-- Run release_expired_orders every 5 minutes when pg_cron is available
-- (Supabase: Database → Extensions → pg_cron). Skipped silently otherwise.
DO $cron$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron not available; use the /api/cron/release-orders route instead';
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    EXECUTE $sql$SELECT cron.schedule('release-expired-orders', '*/5 * * * *', 'SELECT public.release_expired_orders()')$sql$;
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not schedule release-expired-orders: %', SQLERRM;
END;
$cron$;

-- ---------------------------------------------------------------------------
-- 4. BOG callback state machine (service role only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.apply_bog_payment_status(
  p_provider_order_id TEXT,
  p_order_status TEXT,
  p_split_status TEXT,
  p_request_amount NUMERIC,
  p_refund_amount NUMERIC
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_order public.market_orders%ROWTYPE;
  v_listing public.listings%ROWTYPE;
  v_payout TEXT;
  v_refund NUMERIC;
  v_other_open BOOLEAN;
BEGIN
  SELECT * INTO v_order FROM public.market_orders WHERE provider_order_id = p_provider_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF p_request_amount IS DISTINCT FROM v_order.amount_gel THEN RETURN 'amount_mismatch'; END IF;

  INSERT INTO public.payment_events (order_id, provider, provider_event_id, event_type)
  VALUES (
    v_order.id, 'bog',
    p_provider_order_id || ':' || COALESCE(p_order_status, 'unknown') || ':' || COALESCE(p_split_status, 'none')
      || ':' || COALESCE(p_refund_amount::TEXT, '0'),
    COALESCE(p_order_status, 'unknown') || ':' || COALESCE(p_split_status, 'none')
  )
  ON CONFLICT (provider_event_id) DO NOTHING;

  SELECT * INTO v_listing FROM public.listings WHERE id = v_order.listing_id FOR UPDATE;
  SELECT EXISTS (
    SELECT 1 FROM public.market_orders o
    WHERE o.listing_id = v_order.listing_id AND o.id <> v_order.id AND o.status IN ('pending_payment', 'paid', 'completed')
  ) INTO v_other_open;

  IF p_order_status = 'completed' THEN
    -- Seller payout status only moves forward; it never resets the order status.
    v_payout := CASE
      WHEN v_order.seller_payout_status = 'completed' OR p_split_status = 'completed' THEN 'completed'
      WHEN p_split_status IN ('rejected', 'canceled') THEN 'failed'
      ELSE 'pending'
    END;
    UPDATE public.market_orders
    SET seller_payout_status = v_payout,
        seller_received_gel = CASE WHEN v_payout = 'completed' THEN v_order.amount_gel ELSE 0 END
    WHERE id = v_order.id;

    IF v_order.status = 'pending_payment' THEN
      UPDATE public.market_orders SET status = 'paid', paid_at = NOW() WHERE id = v_order.id;
      IF v_listing.category_slug <> 'services' AND v_listing.status = 'reserved' THEN
        UPDATE public.listings SET status = 'sold' WHERE id = v_listing.id;
      END IF;
      RETURN 'paid';
    ELSIF v_order.status IN ('expired', 'payment_failed', 'cancelled') THEN
      -- Late payment: accept it, but never sell the same item twice.
      IF v_listing.category_slug = 'services' THEN
        UPDATE public.market_orders SET status = 'paid', paid_at = NOW() WHERE id = v_order.id;
        RETURN 'paid_late';
      ELSIF v_listing.status IN ('active', 'reserved') AND NOT v_other_open THEN
        UPDATE public.market_orders SET status = 'paid', paid_at = NOW() WHERE id = v_order.id;
        UPDATE public.listings SET status = 'sold' WHERE id = v_listing.id;
        RETURN 'paid_late';
      ELSE
        UPDATE public.market_orders SET status = 'paid', paid_at = NOW(), needs_review = TRUE WHERE id = v_order.id;
        RETURN 'needs_review';
      END IF;
    END IF;
    RETURN 'payout_updated';

  ELSIF p_order_status = 'rejected' THEN
    IF v_order.status = 'pending_payment' THEN
      UPDATE public.market_orders SET status = 'payment_failed' WHERE id = v_order.id;
      IF v_listing.status = 'reserved' AND NOT v_other_open THEN
        UPDATE public.listings SET status = 'active' WHERE id = v_listing.id;
      END IF;
      RETURN 'failed';
    END IF;
    RETURN 'ignored';

  ELSIF p_order_status = 'refunded' THEN
    IF v_order.status IN ('paid', 'completed') THEN
      UPDATE public.market_orders SET status = 'refunded', refunded_gel = v_order.amount_gel WHERE id = v_order.id;
      IF v_listing.category_slug <> 'services' AND v_listing.status = 'sold' AND NOT v_other_open THEN
        UPDATE public.listings SET status = 'active' WHERE id = v_listing.id;
      END IF;
      RETURN 'refunded';
    END IF;
    RETURN 'ignored';

  ELSIF p_order_status = 'refunded_partially' THEN
    v_refund := LEAST(v_order.amount_gel, GREATEST(COALESCE(p_refund_amount, 0), v_order.refunded_gel));
    UPDATE public.market_orders SET refunded_gel = v_refund WHERE id = v_order.id;
    UPDATE public.market_orders SET needs_review = TRUE WHERE id = v_order.id AND v_order.seller_payout_status = 'completed';
    RETURN 'refunded_partially';
  END IF;

  RETURN 'ignored';
END;
$function$;
REVOKE ALL ON FUNCTION public.apply_bog_payment_status(TEXT, TEXT, TEXT, NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_bog_payment_status(TEXT, TEXT, TEXT, NUMERIC, NUMERIC) TO service_role;

-- Orders that need a human decision (late payment for an item sold elsewhere, partial refunds after payout).
CREATE OR REPLACE FUNCTION public.admin_list_orders_needing_review()
RETURNS TABLE (
  id UUID, listing_id UUID, listing_title TEXT, buyer_id UUID, seller_id UUID,
  status TEXT, amount_gel NUMERIC, refunded_gel NUMERIC, provider_order_id TEXT, created_at TIMESTAMPTZ, paid_at TIMESTAMPTZ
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
  SELECT o.id, o.listing_id, l.title, o.buyer_id, o.seller_id, o.status, o.amount_gel, o.refunded_gel,
         o.provider_order_id, o.created_at, o.paid_at
  FROM public.market_orders o JOIN public.listings l ON l.id = o.listing_id
  WHERE o.needs_review
  ORDER BY o.created_at DESC
  LIMIT 200;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_list_orders_needing_review() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_orders_needing_review() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_resolve_order_review(p_order_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.market_orders SET needs_review = FALSE WHERE id = p_order_id;
  RETURN FOUND;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_resolve_order_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_order_review(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Photo limit and view counter
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_listing_photo_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  -- Serialise concurrent uploads for the same listing.
  PERFORM 1 FROM public.listings WHERE id = NEW.listing_id FOR UPDATE;
  IF (SELECT count(*) FROM public.listing_images WHERE listing_id = NEW.listing_id) >= 6 THEN
    RAISE EXCEPTION 'A listing can have at most 6 photos' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_listing_photo_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS listing_images_limit ON public.listing_images;
CREATE TRIGGER listing_images_limit
  BEFORE INSERT ON public.listing_images
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_photo_limit();

CREATE OR REPLACE FUNCTION public.increment_listing_view(p_listing_id UUID)
RETURNS VOID
LANGUAGE SQL
SECURITY DEFINER
SET search_path = ''
AS $function$
  UPDATE public.listings
  SET views = views + 1
  WHERE id = p_listing_id AND status = 'active' AND owner_id IS DISTINCT FROM auth.uid();
$function$;
REVOKE ALL ON FUNCTION public.increment_listing_view(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_listing_view(UUID) TO anon, authenticated;
