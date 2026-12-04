-- Checks for 0009_exchange_flow.sql. Run as postgres; everything is rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'giver@test.local', '{"full_name":"Giver"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'taker@test.local', '{"full_name":"Taker"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'third@test.local', '{"full_name":"Third"}');
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug, exchange_for) VALUES
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'free', 'books', 'Free book here', 'tbilisi', NULL),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'exchange', 'books', 'Exchange item', 'tbilisi', 'anything'),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b2', 'exchange', 'books', 'Takers item', 'tbilisi', 'anything');
INSERT INTO public.conversations (id, listing_id, buyer_id, seller_id) VALUES
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1'),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ BEGIN
  -- 1. exchange without an offered item is rejected
  BEGIN PERFORM public.propose_deal('50000000-0000-0000-0000-000000000002', NULL);
    RAISE EXCEPTION 'CHECK 1 FAILED'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  -- 2. offering someone else's listing is rejected
  BEGIN PERFORM public.propose_deal('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'CHECK 2 FAILED'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  PERFORM public.propose_deal('50000000-0000-0000-0000-000000000001');
  PERFORM public.propose_deal('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003');
  -- 3. duplicate request is rejected
  BEGIN PERFORM public.propose_deal('50000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'CHECK 3 FAILED'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  -- 4. taker cannot accept
  BEGIN PERFORM public.accept_deal('50000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'CHECK 4 FAILED'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
  -- 5. direct writes are blocked
  BEGIN UPDATE public.deals SET status = 'completed';
    RAISE EXCEPTION 'CHECK 5 FAILED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.deals) THEN RAISE EXCEPTION 'CHECK 6 FAILED: outsider sees deals'; END IF;
  BEGIN PERFORM public.cancel_deal('50000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'CHECK 6 FAILED'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  PERFORM public.accept_deal('50000000-0000-0000-0000-000000000001');
  IF (SELECT status FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001') <> 'reserved' THEN RAISE EXCEPTION 'CHECK 7 FAILED: not reserved'; END IF;
  PERFORM public.cancel_deal('50000000-0000-0000-0000-000000000001');
  IF (SELECT status FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001') <> 'active' THEN RAISE EXCEPTION 'CHECK 8 FAILED: not released'; END IF;
  -- exchange: accept and complete closes both items
  PERFORM public.accept_deal('50000000-0000-0000-0000-000000000002');
  PERFORM public.complete_deal('50000000-0000-0000-0000-000000000002');
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000003') THEN
    RAISE EXCEPTION 'CHECK 11 FAILED: giver cannot see offered listing after the deal'; END IF;
  IF (SELECT count(*) FROM public.messages WHERE conversation_id = '50000000-0000-0000-0000-000000000002') < 3 THEN
    RAISE EXCEPTION 'CHECK 10 FAILED: messages not posted'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000002') THEN
    RAISE EXCEPTION 'CHECK 12 FAILED: taker cannot see the closed listing of the conversation'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.listings WHERE id IN ('40000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000003')) THEN
    RAISE EXCEPTION 'CHECK 13 FAILED: outsider sees closed listings'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.listings WHERE status = 'sold' AND id IN ('40000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000003')) <> 2 THEN
    RAISE EXCEPTION 'CHECK 9 FAILED: both items should be closed'; END IF;
END $$;
DO $$ BEGIN RAISE NOTICE '0009 checks passed'; END $$;
ROLLBACK;
