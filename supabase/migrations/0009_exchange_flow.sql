-- 0009: exchange / giveaway flow (request -> accept & reserve -> handed over).
-- Idempotent: safe to run more than once.

CREATE TABLE IF NOT EXISTS public.deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL UNIQUE REFERENCES public.conversations(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  giver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  taker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  offered_listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'accepted', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deals_listing_idx ON public.deals (listing_id, status);
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants read deals" ON public.deals;
CREATE POLICY "Participants read deals" ON public.deals FOR SELECT TO authenticated
  USING (giver_id = (SELECT auth.uid()) OR taker_id = (SELECT auth.uid()) OR public.is_admin());
REVOKE ALL ON public.deals FROM anon, authenticated;
GRANT SELECT ON public.deals TO authenticated;

-- Writes only through the functions below.

CREATE OR REPLACE FUNCTION public._deal_post(p_conversation_id UUID, p_sender UUID, p_body TEXT)
RETURNS VOID LANGUAGE SQL SECURITY DEFINER SET search_path = ''
AS $function$
  INSERT INTO public.messages (conversation_id, sender_id, body) VALUES (p_conversation_id, p_sender, p_body);
$function$;
REVOKE ALL ON FUNCTION public._deal_post(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- Taker asks for a free item, or offers one of their own listings for an exchange.
CREATE OR REPLACE FUNCTION public.propose_deal(p_conversation_id UUID, p_offered_listing_id UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_conv public.conversations%ROWTYPE;
  v_listing public.listings%ROWTYPE;
  v_offered public.listings%ROWTYPE;
  v_deal public.deals%ROWTYPE;
  v_id UUID;
  v_body TEXT;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_conv FROM public.conversations WHERE id = p_conversation_id;
  IF NOT FOUND OR v_conv.buyer_id <> auth.uid() THEN RAISE EXCEPTION 'Conversation not found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = v_conv.listing_id FOR UPDATE;
  IF NOT FOUND OR v_listing.status <> 'active' OR v_listing.removed_by_admin THEN
    RAISE EXCEPTION 'Listing is not available' USING ERRCODE = '22023';
  END IF;
  IF v_listing.type NOT IN ('free', 'exchange') OR NOT public.listing_type_enabled(v_listing.type) THEN
    RAISE EXCEPTION 'This listing does not support requests' USING ERRCODE = '22023';
  END IF;

  IF v_listing.type = 'exchange' THEN
    IF p_offered_listing_id IS NULL THEN RAISE EXCEPTION 'Offer one of your items' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_offered FROM public.listings WHERE id = p_offered_listing_id;
    IF NOT FOUND OR v_offered.owner_id <> auth.uid() OR v_offered.status <> 'active' OR v_offered.id = v_listing.id THEN
      RAISE EXCEPTION 'Offered listing is not valid' USING ERRCODE = '22023';
    END IF;
    v_body := 'შემოგთავაზე გაცვლა: ' || v_offered.title;
  ELSE
    p_offered_listing_id := NULL;
    v_body := 'მინდა ეს ნივთი. შემიძლია წავიღო.';
  END IF;

  SELECT * INTO v_deal FROM public.deals WHERE conversation_id = p_conversation_id FOR UPDATE;
  IF FOUND THEN
    IF v_deal.status IN ('proposed', 'accepted') THEN RAISE EXCEPTION 'Request already open' USING ERRCODE = '22023'; END IF;
    IF v_deal.status = 'completed' THEN RAISE EXCEPTION 'Already completed' USING ERRCODE = '22023'; END IF;
    UPDATE public.deals SET status = 'proposed', offered_listing_id = p_offered_listing_id, updated_at = now() WHERE id = v_deal.id;
    v_id := v_deal.id;
  ELSE
    INSERT INTO public.deals (conversation_id, listing_id, giver_id, taker_id, offered_listing_id)
    VALUES (p_conversation_id, v_listing.id, v_listing.owner_id, auth.uid(), p_offered_listing_id) RETURNING id INTO v_id;
  END IF;
  PERFORM public._deal_post(p_conversation_id, auth.uid(), v_body);
  RETURN v_id;
END;
$function$;

-- Giver accepts: the listing is reserved for this person.
CREATE OR REPLACE FUNCTION public.accept_deal(p_conversation_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_deal public.deals%ROWTYPE;
  v_listing public.listings%ROWTYPE;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_deal FROM public.deals WHERE conversation_id = p_conversation_id FOR UPDATE;
  IF NOT FOUND OR v_deal.giver_id <> auth.uid() OR v_deal.status <> 'proposed' THEN
    RAISE EXCEPTION 'Nothing to accept' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO v_listing FROM public.listings WHERE id = v_deal.listing_id FOR UPDATE;
  IF v_listing.status <> 'active' OR v_listing.removed_by_admin THEN
    RAISE EXCEPTION 'Listing is not available' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.market_orders o WHERE o.listing_id = v_listing.id AND o.status IN ('pending_payment', 'paid')) THEN
    RAISE EXCEPTION 'Listing has an open order' USING ERRCODE = '22023';
  END IF;
  UPDATE public.listings SET status = 'reserved' WHERE id = v_listing.id;
  UPDATE public.deals SET status = 'accepted', updated_at = now() WHERE id = v_deal.id;
  PERFORM public._deal_post(p_conversation_id, auth.uid(), 'დავჯავშნე შენთვის. შეთანხმდით შეხვედრის დროსა და ადგილზე.');
END;
$function$;

-- Either side cancels (giver declining a request counts too). A reservation is released.
CREATE OR REPLACE FUNCTION public.cancel_deal(p_conversation_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_deal public.deals%ROWTYPE;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_deal FROM public.deals WHERE conversation_id = p_conversation_id FOR UPDATE;
  IF NOT FOUND OR auth.uid() NOT IN (v_deal.giver_id, v_deal.taker_id) OR v_deal.status NOT IN ('proposed', 'accepted') THEN
    RAISE EXCEPTION 'Nothing to cancel' USING ERRCODE = 'P0002';
  END IF;
  IF v_deal.status = 'accepted' THEN
    UPDATE public.listings SET status = 'active' WHERE id = v_deal.listing_id AND status = 'reserved' AND NOT removed_by_admin;
  END IF;
  UPDATE public.deals SET status = 'cancelled', updated_at = now() WHERE id = v_deal.id;
  PERFORM public._deal_post(p_conversation_id, auth.uid(),
    CASE WHEN v_deal.status = 'proposed' AND auth.uid() = v_deal.giver_id THEN 'ამჯერად ვერ შევთანხმდებით.'
         ELSE 'გავაუქმე ეს შეთანხმება.' END);
END;
$function$;

-- Giver confirms the handover: listing (and the offered item of an exchange) is closed.
CREATE OR REPLACE FUNCTION public.complete_deal(p_conversation_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_deal public.deals%ROWTYPE;
BEGIN
  IF NOT public.is_active_user() THEN RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_deal FROM public.deals WHERE conversation_id = p_conversation_id FOR UPDATE;
  IF NOT FOUND OR v_deal.giver_id <> auth.uid() OR v_deal.status <> 'accepted' THEN
    RAISE EXCEPTION 'Nothing to complete' USING ERRCODE = 'P0002';
  END IF;
  UPDATE public.listings SET status = 'sold' WHERE id = v_deal.listing_id AND status = 'reserved';
  IF v_deal.offered_listing_id IS NOT NULL THEN
    UPDATE public.listings SET status = 'sold' WHERE id = v_deal.offered_listing_id AND owner_id = v_deal.taker_id AND status = 'active';
  END IF;
  UPDATE public.deals SET status = 'completed', updated_at = now() WHERE id = v_deal.id;
  PERFORM public._deal_post(p_conversation_id, auth.uid(), 'ნივთი გადაცემულია. მადლობა!');
END;
$function$;

REVOKE ALL ON FUNCTION public.propose_deal(UUID, UUID), public.accept_deal(UUID), public.cancel_deal(UUID), public.complete_deal(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.propose_deal(UUID, UUID), public.accept_deal(UUID), public.cancel_deal(UUID), public.complete_deal(UUID) TO authenticated;

-- People in a conversation or deal can still see the listings involved after they stop being public
-- (reserved / closed), so the chat can keep showing titles and status.
DROP POLICY IF EXISTS "Conversation participants read listing" ON public.listings;
CREATE POLICY "Conversation participants read listing" ON public.listings FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversations c
            WHERE c.listing_id = listings.id AND (c.buyer_id = (SELECT auth.uid()) OR c.seller_id = (SELECT auth.uid())))
    OR EXISTS (SELECT 1 FROM public.deals d
               WHERE d.offered_listing_id = listings.id AND (d.giver_id = (SELECT auth.uid()) OR d.taker_id = (SELECT auth.uid())))
  );
