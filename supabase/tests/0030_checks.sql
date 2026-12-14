-- Checks for 0030_admin_delete_listings.sql. Run as postgres; rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000030a1', 'o30@test.local', '{"full_name":"Owner 29"}'),
  ('00000000-0000-0000-0000-0000000030b1', 'b30@test.local', '{"full_name":"Buyer 29"}'),
  ('00000000-0000-0000-0000-0000000030ad', 'a30@test.local', '{"full_name":"Admin 29"}');
UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-0000000030ad';
INSERT INTO public.listings (id, owner_id, type, category_slug, title, city_slug) VALUES
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000030a1', 'free', 'books', 'Zzq30 delete me', 'tbilisi'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000030a1', 'free', 'books', 'Zzq30 has order', 'tbilisi'),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000030a1', 'free', 'books', 'Zzq30 untouched', 'tbilisi');
INSERT INTO public.listing_images (listing_id, storage_path) VALUES
  ('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001/a.jpg');
INSERT INTO public.conversations (id, listing_id, buyer_id, seller_id) VALUES
  ('30000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000030b1', '00000000-0000-0000-0000-0000000030a1');
INSERT INTO public.messages (conversation_id, sender_id, body) VALUES
  ('30000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000030b1', 'hello');
INSERT INTO public.market_orders (listing_id, buyer_id, seller_id, amount_gel, idempotency_key) VALUES
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000030b1', '00000000-0000-0000-0000-0000000030a1', 10, gen_random_uuid());

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000030a1","role":"authenticated"}', true);
DO $$ BEGIN
  PERFORM public.admin_delete_listings(ARRAY['30000000-0000-0000-0000-000000000003'::uuid]);
  RAISE EXCEPTION 'CHECK 1 FAILED: non-admin deleted';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000030ad","role":"authenticated"}', true);
DO $$
DECLARE gone INT; kept INT;
BEGIN
  SELECT count(*) FILTER (WHERE NOT kept_for_orders), count(*) FILTER (WHERE kept_for_orders) INTO gone, kept
  FROM public.admin_delete_listings(ARRAY['30000000-0000-0000-0000-000000000001'::uuid, '30000000-0000-0000-0000-000000000002'::uuid]);
  IF gone <> 1 OR kept <> 1 THEN RAISE EXCEPTION 'CHECK 2 FAILED: gone %, kept %', gone, kept; END IF;
END $$;
RESET ROLE;
DO $$
DECLARE n INT;
BEGIN
  SELECT count(*) INTO n FROM public.listings WHERE title LIKE 'Zzq30%';
  IF n <> 2 THEN RAISE EXCEPTION 'CHECK 3 FAILED: % listings left', n; END IF;
  SELECT (SELECT count(*) FROM public.listing_images WHERE listing_id = '30000000-0000-0000-0000-000000000001')
       + (SELECT count(*) FROM public.conversations WHERE id = '30000000-0000-0000-0000-0000000000c1')
       + (SELECT count(*) FROM public.messages WHERE conversation_id = '30000000-0000-0000-0000-0000000000c1') INTO n;
  IF n <> 0 THEN RAISE EXCEPTION 'CHECK 4 FAILED: % related rows left', n; END IF;
  SELECT count(*) INTO n FROM public.admin_audit_log WHERE action = 'delete_listing' AND target_id = '30000000-0000-0000-0000-000000000001';
  IF n <> 1 THEN RAISE EXCEPTION 'CHECK 5 FAILED: audit %', n; END IF;
END $$;
DO $$ BEGIN RAISE NOTICE '0030 checks passed'; END $$;
ROLLBACK;
