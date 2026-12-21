-- Checks for 0032_messages_hardening.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000032a1', 'giver32@test.local', '{"full_name":"Giver 32"}'),
  ('00000000-0000-0000-0000-0000000032b2', 'taker32@test.local', '{"full_name":"Taker 32"}');
INSERT INTO public.listings (id, owner_id, type, status, category_slug, title, city_slug) VALUES
  ('32000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000032a1', 'free', 'active', 'books', 'Free book 32', 'tbilisi');
INSERT INTO public.conversations (id, listing_id, buyer_id, seller_id) VALUES
  ('32100000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000032b2', '00000000-0000-0000-0000-0000000032a1');

-- B4: taker may send a normal message but cannot set created_at / read_at / id.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032b2","role":"authenticated"}', true);
DO $$ BEGIN
  INSERT INTO public.messages (conversation_id, sender_id, body) VALUES ('32100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000032b2', 'hello');
  BEGIN INSERT INTO public.messages (conversation_id, sender_id, body, created_at) VALUES ('32100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000032b2', 'old', now() - interval '3 days');
    RAISE EXCEPTION 'CHECK 1 FAILED: created_at writable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.messages (conversation_id, sender_id, body, read_at) VALUES ('32100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000032b2', 'seen', now());
    RAISE EXCEPTION 'CHECK 2 FAILED: read_at writable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.messages (id, conversation_id, sender_id, body) VALUES (gen_random_uuid(), '32100000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000032b2', 'id');
    RAISE EXCEPTION 'CHECK 3 FAILED: id writable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM public.propose_deal('32100000-0000-0000-0000-000000000001');
END $$;

-- Giver accepts, then the taker blocks the giver (as postgres), then both paths still work.
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032a1","role":"authenticated"}', true);
SELECT public.accept_deal('32100000-0000-0000-0000-000000000001');
RESET ROLE;
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES ('00000000-0000-0000-0000-0000000032b2', '00000000-0000-0000-0000-0000000032a1');
DO $$ BEGIN IF (SELECT status FROM public.listings WHERE id = '32000000-0000-0000-0000-000000000001') <> 'reserved' THEN RAISE EXCEPTION 'setup: not reserved'; END IF; END $$;

-- B2: cancel works while blocked and frees the listing; no new chat message appears.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032a1","role":"authenticated"}', true);
SELECT public.cancel_deal('32100000-0000-0000-0000-000000000001');
RESET ROLE;
DO $$ BEGIN
  IF (SELECT status FROM public.listings WHERE id = '32000000-0000-0000-0000-000000000001') <> 'active' THEN RAISE EXCEPTION 'CHECK 4 FAILED: listing still reserved'; END IF;
  IF (SELECT status FROM public.deals WHERE conversation_id = '32100000-0000-0000-0000-000000000001') <> 'cancelled' THEN RAISE EXCEPTION 'CHECK 5 FAILED: deal not cancelled'; END IF;
  IF EXISTS (SELECT 1 FROM public.messages WHERE conversation_id = '32100000-0000-0000-0000-000000000001' AND body LIKE 'გავაუქმე%') THEN RAISE EXCEPTION 'CHECK 6 FAILED: message posted despite block'; END IF;
END $$;

-- Complete also works while blocked (new deal after unblocking, accepted, then blocked again).
DELETE FROM public.user_blocks;
DELETE FROM public.deals WHERE conversation_id = '32100000-0000-0000-0000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032b2","role":"authenticated"}', true);
SELECT public.propose_deal('32100000-0000-0000-0000-000000000001');
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032a1","role":"authenticated"}', true);
SELECT public.accept_deal('32100000-0000-0000-0000-000000000001');
RESET ROLE;
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES ('00000000-0000-0000-0000-0000000032b2', '00000000-0000-0000-0000-0000000032a1');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000032a1","role":"authenticated"}', true);
SELECT public.complete_deal('32100000-0000-0000-0000-000000000001');
RESET ROLE;
DO $$ BEGIN
  IF (SELECT status FROM public.listings WHERE id = '32000000-0000-0000-0000-000000000001') <> 'sold' THEN RAISE EXCEPTION 'CHECK 7 FAILED: not sold'; END IF;
  RAISE NOTICE '0032 checks passed';
END $$;
ROLLBACK;
