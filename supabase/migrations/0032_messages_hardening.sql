-- 0032: audit stage 5, findings B2 and B4. Idempotent.
-- (B1 is already fixed by 0029: an owner cannot delete a listing that has a conversation or a report.)

-- ---------------------------------------------------------------------------
-- B2. After a booking, a block between the two users made cancel_deal and
--     complete_deal fail (their automatic chat message was refused by the block
--     trigger), so the listing stayed "reserved" for ever.
--     Now the automatic message is simply not posted while a block exists; the
--     deal state change itself goes through.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._deal_post(p_conversation_id UUID, p_sender UUID, p_body TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_conv public.conversations%ROWTYPE;
BEGIN
  SELECT * INTO v_conv FROM public.conversations WHERE id = p_conversation_id;
  IF NOT FOUND OR public.is_blocked_between(v_conv.buyer_id, v_conv.seller_id) THEN RETURN; END IF;
  INSERT INTO public.messages (conversation_id, sender_id, body) VALUES (p_conversation_id, p_sender, p_body);
END;
$function$;
REVOKE ALL ON FUNCTION public._deal_post(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- B4. Signed-in users could write created_at, read_at and id of a message, which
--     bypassed the sending limit (back-dated rows are not counted). Only the
--     three real columns may be written now; the rest is filled by the database.
--     read_at stays updatable (recipient marks messages as read, policy-guarded).
-- ---------------------------------------------------------------------------
REVOKE INSERT ON public.messages FROM authenticated;
GRANT INSERT (conversation_id, sender_id, body) ON public.messages TO authenticated;
