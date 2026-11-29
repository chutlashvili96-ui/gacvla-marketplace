-- User messaging, seller payout accounts, and split sales/purchases history.
-- Requires 0001_profiles_and_auth.sql and 0002_marketplace_core.sql.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
GRANT UPDATE (phone) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin');
$function$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT conversations_distinct_users CHECK (buyer_id <> seller_id),
  UNIQUE (listing_id, buyer_id)
);

CREATE INDEX IF NOT EXISTS conversations_buyer_idx ON public.conversations (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS conversations_seller_idx ON public.conversations (seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS messages_conversation_idx ON public.messages (conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.seller_payout_accounts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  iban TEXT NOT NULL CHECK (iban ~ '^GE[0-9]{2}[A-Z]{2}[0-9A-Z]{16}$'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.market_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'paid', 'completed', 'cancelled', 'refunded', 'payment_failed')),
  amount_gel NUMERIC(12, 2) NOT NULL CHECK (amount_gel > 0),
  refunded_gel NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refunded_gel >= 0 AND refunded_gel <= amount_gel),
  seller_received_gel NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (seller_received_gel >= 0),
  seller_payout_status TEXT NOT NULL DEFAULT 'pending' CHECK (seller_payout_status IN ('pending', 'completed', 'failed')),
  currency TEXT NOT NULL DEFAULT 'GEL' CHECK (currency = 'GEL'),
  payment_provider TEXT NOT NULL DEFAULT 'bog',
  provider_order_id TEXT UNIQUE,
  idempotency_key UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  CONSTRAINT market_orders_distinct_users CHECK (buyer_id <> seller_id),
  UNIQUE (buyer_id, idempotency_key)
);

ALTER TABLE public.market_orders DROP CONSTRAINT IF EXISTS market_orders_status_check;
ALTER TABLE public.market_orders ADD CONSTRAINT market_orders_status_check
  CHECK (status IN ('pending_payment', 'paid', 'completed', 'cancelled', 'refunded', 'payment_failed'));
ALTER TABLE public.market_orders ADD COLUMN IF NOT EXISTS refunded_gel NUMERIC(12, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS market_orders_buyer_idx ON public.market_orders (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS market_orders_seller_idx ON public.market_orders (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS market_orders_listing_idx ON public.market_orders (listing_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS market_orders_one_open_per_buyer_listing
  ON public.market_orders (buyer_id, listing_id)
  WHERE status IN ('pending_payment', 'paid');

CREATE TABLE IF NOT EXISTS public.payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.market_orders(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL DEFAULT 'bog',
  provider_event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_payout_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants read conversations" ON public.conversations;
CREATE POLICY "Participants read conversations" ON public.conversations FOR SELECT TO authenticated
  USING (buyer_id = (SELECT auth.uid()) OR seller_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Participants read messages" ON public.messages;
CREATE POLICY "Participants read messages" ON public.messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id AND (c.buyer_id = (SELECT auth.uid()) OR c.seller_id = (SELECT auth.uid()))
  ));

DROP POLICY IF EXISTS "Participants send messages" ON public.messages;
CREATE POLICY "Participants send messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id AND (c.buyer_id = (SELECT auth.uid()) OR c.seller_id = (SELECT auth.uid()))
  ));

DROP POLICY IF EXISTS "Recipient marks messages read" ON public.messages;
CREATE POLICY "Recipient marks messages read" ON public.messages FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id
      AND ((c.buyer_id = (SELECT auth.uid()) AND sender_id = c.seller_id)
        OR (c.seller_id = (SELECT auth.uid()) AND sender_id = c.buyer_id))
  ))
  WITH CHECK (read_at IS NOT NULL);

DROP POLICY IF EXISTS "Users manage own payout account" ON public.seller_payout_accounts;
CREATE POLICY "Users manage own payout account" ON public.seller_payout_accounts FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Order parties read their orders" ON public.market_orders;
CREATE POLICY "Order parties read their orders" ON public.market_orders FOR SELECT TO authenticated
  USING (buyer_id = (SELECT auth.uid()) OR seller_id = (SELECT auth.uid()));

REVOKE ALL ON public.payment_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.conversations, public.market_orders FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.messages FROM anon, authenticated;
GRANT SELECT ON public.conversations, public.messages, public.market_orders, public.seller_payout_accounts TO authenticated;
GRANT INSERT ON public.messages TO authenticated;
GRANT UPDATE (read_at) ON public.messages TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.seller_payout_accounts TO authenticated;
GRANT ALL ON public.payment_events TO service_role;
GRANT ALL ON public.market_orders TO service_role;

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
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF char_length(trim(COALESCE(p_first_message, ''))) NOT BETWEEN 1 AND 4000 THEN
    RAISE EXCEPTION 'Invalid message' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'active';
  IF NOT FOUND OR v_listing.owner_id = v_user_id THEN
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
  IF v_buyer_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  SELECT id INTO v_order_id FROM public.market_orders
  WHERE buyer_id = v_buyer_id AND listing_id = p_listing_id AND status = 'pending_payment'
  ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN RETURN v_order_id; END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'active' FOR UPDATE;
  IF NOT FOUND OR v_listing.owner_id = v_buyer_id OR v_listing.type <> 'sell' OR v_listing.price_gel IS NULL OR v_listing.price_gel <= 0 THEN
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

CREATE OR REPLACE FUNCTION public.get_account_activity()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_user_id UUID := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'messages', COALESCE((
      SELECT jsonb_agg(row_to_json(t)) FROM (
        SELECT c.id, c.listing_id, l.title AS listing_title,
               (SELECT m.body FROM public.messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
               (SELECT m.created_at FROM public.messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
               (SELECT count(*) FROM public.messages m WHERE m.conversation_id = c.id AND m.sender_id <> v_user_id AND m.read_at IS NULL) AS unread_count
        FROM public.conversations c JOIN public.listings l ON l.id = c.listing_id
        WHERE c.buyer_id = v_user_id OR c.seller_id = v_user_id
        ORDER BY c.created_at DESC LIMIT 20
      ) t
    ), '[]'::jsonb),
    'sales', COALESCE((
      SELECT jsonb_agg(row_to_json(t)) FROM (
        SELECT o.id, o.listing_id, l.title AS listing_title, o.amount_gel, o.refunded_gel, o.status, o.created_at, o.paid_at
        FROM public.market_orders o JOIN public.listings l ON l.id = o.listing_id
        WHERE o.seller_id = v_user_id ORDER BY o.created_at DESC LIMIT 20
      ) t
    ), '[]'::jsonb),
    'purchases', COALESCE((
      SELECT jsonb_agg(row_to_json(t)) FROM (
        SELECT o.id, o.listing_id, l.title AS listing_title, o.amount_gel, o.refunded_gel, o.status, o.created_at, o.paid_at
        FROM public.market_orders o JOIN public.listings l ON l.id = o.listing_id
        WHERE o.buyer_id = v_user_id ORDER BY o.created_at DESC LIMIT 20
      ) t
    ), '[]'::jsonb),
    'sales_total_gel', COALESCE((SELECT sum(o.amount_gel - o.refunded_gel) FROM public.market_orders o WHERE o.seller_id = v_user_id AND o.status IN ('paid', 'completed')), 0),
    'purchases_total_gel', COALESCE((SELECT sum(o.amount_gel - o.refunded_gel) FROM public.market_orders o WHERE o.buyer_id = v_user_id AND o.status IN ('paid', 'completed')), 0)
    , 'seller_received_gel', COALESCE((SELECT sum(o.seller_received_gel) FROM public.market_orders o WHERE o.seller_id = v_user_id AND o.seller_payout_status = 'completed'), 0)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_user_activity(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'listings', COALESCE((SELECT jsonb_agg(row_to_json(t)) FROM (
      SELECT l.id, l.title, l.type, l.status, l.price_gel, l.city_slug, l.district_slug, l.created_at
      FROM public.listings l
      WHERE l.owner_id = p_user_id
      ORDER BY l.created_at DESC LIMIT 50
    ) t), '[]'::jsonb),
    'messages', COALESCE((SELECT jsonb_agg(row_to_json(t)) FROM (
      SELECT c.id, c.listing_id, l.title AS listing_title,
             (SELECT m.body FROM public.messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
             (SELECT m.created_at FROM public.messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
      FROM public.conversations c JOIN public.listings l ON l.id = c.listing_id
      WHERE c.buyer_id = p_user_id OR c.seller_id = p_user_id
      ORDER BY c.created_at DESC LIMIT 50
    ) t), '[]'::jsonb),
    'sales', COALESCE((SELECT jsonb_agg(row_to_json(t)) FROM (
      SELECT o.id, l.title AS listing_title, o.amount_gel, o.refunded_gel, o.status, o.created_at, o.paid_at
      FROM public.market_orders o JOIN public.listings l ON l.id = o.listing_id
      WHERE o.seller_id = p_user_id ORDER BY o.created_at DESC LIMIT 50
    ) t), '[]'::jsonb),
    'purchases', COALESCE((SELECT jsonb_agg(row_to_json(t)) FROM (
      SELECT o.id, l.title AS listing_title, o.amount_gel, o.refunded_gel, o.status, o.created_at, o.paid_at
      FROM public.market_orders o JOIN public.listings l ON l.id = o.listing_id
      WHERE o.buyer_id = p_user_id ORDER BY o.created_at DESC LIMIT 50
    ) t), '[]'::jsonb),
    'sales_total_gel', COALESCE((SELECT sum(o.amount_gel - o.refunded_gel) FROM public.market_orders o WHERE o.seller_id = p_user_id AND o.status IN ('paid', 'completed')), 0),
    'purchases_total_gel', COALESCE((SELECT sum(o.amount_gel - o.refunded_gel) FROM public.market_orders o WHERE o.buyer_id = p_user_id AND o.status IN ('paid', 'completed')), 0)
    , 'seller_received_gel', COALESCE((SELECT sum(o.seller_received_gel) FROM public.market_orders o WHERE o.seller_id = p_user_id AND o.seller_payout_status = 'completed'), 0)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_market_order(p_order_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  UPDATE public.market_orders SET status = 'completed', completed_at = NOW()
  WHERE id = p_order_id AND buyer_id = auth.uid() AND status = 'paid';
  IF NOT FOUND THEN RAISE EXCEPTION 'Order cannot be completed' USING ERRCODE = '22023'; END IF;
  RETURN TRUE;
END;
$function$;

REVOKE ALL ON FUNCTION public.start_conversation(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_market_order(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_account_activity() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_user_activity(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_conversation(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_market_order(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_activity() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_activity(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.complete_market_order(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_market_order(UUID) TO authenticated;
