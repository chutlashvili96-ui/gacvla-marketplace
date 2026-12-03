-- Checks for 0006_hardening.sql. Run in the Supabase SQL editor (or psql) as the postgres role.
-- Everything happens inside a transaction that is rolled back, so no data is left behind.
-- A failed check raises an exception that names it; success ends with "0006 checks passed".

BEGIN;

-- Fixtures (as postgres, RLS bypassed) -------------------------------------------------------
-- These checks use paid listings; turn everything on if launch mode (0007) is installed.
DO $$ BEGIN
  IF to_regclass('public.platform_settings') IS NOT NULL THEN
    UPDATE public.platform_settings
    SET payments_enabled = TRUE, enabled_listing_types = '{sell,exchange,free,wanted}', hidden_category_slugs = '{}';
  END IF;
END $$;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local',     '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'buyer@test.local',     '{"full_name":"Buyer"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'suspended@test.local', '{"full_name":"Suspended"}');
UPDATE public.profiles SET is_suspended = TRUE WHERE id = '00000000-0000-0000-0000-0000000000c3';

INSERT INTO public.listings (id, owner_id, type, status, category_slug, title, price_gel, city_slug) VALUES
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'sell', 'active',   'electronics', 'Test listing one', 100, 'tbilisi'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'sell', 'reserved', 'electronics', 'Reserved listing', 100, 'tbilisi'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', 'free', 'active',   'books',       'Photo test listing', NULL, 'tbilisi');

-- An order that expired 5 minutes ago and still holds listing 2.
INSERT INTO public.market_orders (id, listing_id, buyer_id, seller_id, amount_gel, idempotency_key, expires_at, provider_order_id)
VALUES ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
        '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1',
        100, gen_random_uuid(), NOW() - INTERVAL '5 minutes', 'bog-test-expired');

-- A paid order on listing 1 used for the callback checks (listing 1 is reset to active below).
INSERT INTO public.market_orders (id, listing_id, buyer_id, seller_id, status, amount_gel, idempotency_key, provider_order_id, paid_at)
VALUES ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
        '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1',
        'completed', 50, gen_random_uuid(), 'bog-test-completed', NOW());

INSERT INTO public.listing_images (listing_id, storage_path, position)
SELECT '10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003/p' || g || '.jpg', g
FROM generate_series(1, 6) g;

-- 1. Owner cannot change status or views directly --------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

DO $$ BEGIN
  BEGIN
    UPDATE public.listings SET status = 'active' WHERE id = '10000000-0000-0000-0000-000000000002';
    RAISE EXCEPTION 'CHECK 1 FAILED: owner updated status directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.listings SET views = 9999 WHERE id = '10000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'CHECK 1 FAILED: owner updated views directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- 2. Owner cannot edit a reserved listing ------------------------------------------------------
DO $$
DECLARE n INTEGER;
BEGIN
  UPDATE public.listings SET title = 'Changed title here' WHERE id = '10000000-0000-0000-0000-000000000002';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 2 FAILED: reserved listing was edited'; END IF;
  -- but an active one can be edited
  UPDATE public.listings SET title = 'Changed title here' WHERE id = '10000000-0000-0000-0000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 2 FAILED: active listing could not be edited'; END IF;
  -- status changes go through set_listing_status
  PERFORM public.set_listing_status('10000000-0000-0000-0000-000000000001', 'sold');
  PERFORM public.set_listing_status('10000000-0000-0000-0000-000000000001', 'active');
  BEGIN
    PERFORM public.set_listing_status('10000000-0000-0000-0000-000000000002', 'active');
    RAISE EXCEPTION 'CHECK 2 FAILED: set_listing_status released a reserved listing';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
END $$;

-- 3. Suspended user cannot write -----------------------------------------------------------------
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN
    INSERT INTO public.listings (owner_id, type, category_slug, title, city_slug)
    VALUES ('00000000-0000-0000-0000-0000000000c3', 'free', 'books', 'Suspended listing', 'tbilisi');
    RAISE EXCEPTION 'CHECK 3 FAILED: suspended user inserted a listing';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.start_conversation('10000000-0000-0000-0000-000000000001', 'hello');
    RAISE EXCEPTION 'CHECK 3 FAILED: suspended user started a conversation';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.create_market_order('10000000-0000-0000-0000-000000000001', gen_random_uuid());
    RAISE EXCEPTION 'CHECK 3 FAILED: suspended user created an order';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.favorites (user_id, listing_id)
    VALUES ('00000000-0000-0000-0000-0000000000c3', '10000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'CHECK 3 FAILED: suspended user added a favorite';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- 4. Expired order is released ------------------------------------------------------------------
RESET ROLE;
SELECT public.release_expired_orders();
DO $$ BEGIN
  IF (SELECT status FROM public.market_orders WHERE id = '20000000-0000-0000-0000-000000000001') <> 'expired' THEN
    RAISE EXCEPTION 'CHECK 4 FAILED: order was not expired';
  END IF;
  IF (SELECT status FROM public.listings WHERE id = '10000000-0000-0000-0000-000000000002') <> 'active' THEN
    RAISE EXCEPTION 'CHECK 4 FAILED: listing was not released';
  END IF;
END $$;

-- 5. A completed order is not downgraded by a repeated callback ---------------------------------
DO $$ BEGIN
  PERFORM public.apply_bog_payment_status('bog-test-completed', 'completed', 'completed', 50, NULL);
  IF (SELECT status FROM public.market_orders WHERE id = '20000000-0000-0000-0000-000000000002') <> 'completed' THEN
    RAISE EXCEPTION 'CHECK 5 FAILED: completed order was downgraded';
  END IF;
  IF (SELECT seller_payout_status FROM public.market_orders WHERE id = '20000000-0000-0000-0000-000000000002') <> 'completed' THEN
    RAISE EXCEPTION 'CHECK 5 FAILED: payout status not updated';
  END IF;
  -- Late payment for the expired order: listing 2 is active again and has no other order → paid_late.
  IF public.apply_bog_payment_status('bog-test-expired', 'completed', 'processing', 100, NULL) <> 'paid_late' THEN
    RAISE EXCEPTION 'CHECK 5 FAILED: late payment not accepted';
  END IF;
  IF (SELECT status FROM public.listings WHERE id = '10000000-0000-0000-0000-000000000002') <> 'sold' THEN
    RAISE EXCEPTION 'CHECK 5 FAILED: late-paid listing not sold';
  END IF;
  IF public.apply_bog_payment_status('bog-test-expired', 'completed', 'completed', 999, NULL) <> 'amount_mismatch' THEN
    RAISE EXCEPTION 'CHECK 5 FAILED: amount mismatch not detected';
  END IF;
END $$;

-- 6. A seventh photo row is rejected ------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
DO $$ BEGIN
  BEGIN
    INSERT INTO public.listing_images (listing_id, storage_path, position)
    VALUES ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003/p7.jpg', 7);
    RAISE EXCEPTION 'CHECK 6 FAILED: seventh photo was accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;

RESET ROLE;
DO $$ BEGIN RAISE NOTICE '0006 checks passed'; END $$;
ROLLBACK;
