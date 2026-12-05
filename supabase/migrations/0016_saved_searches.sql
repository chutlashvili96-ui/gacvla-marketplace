-- 0016: saved searches and in-app notifications about new matching listings. Idempotent.

CREATE TABLE IF NOT EXISTS public.saved_searches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  q TEXT NOT NULL DEFAULT '' CHECK (char_length(q) <= 80),
  tokens TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(tokens) <= 10),
  city TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  listing_type TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (q <> '' OR city <> '' OR category <> '' OR listing_type <> '')
);
CREATE UNIQUE INDEX IF NOT EXISTS saved_searches_unique ON public.saved_searches (user_id, q, city, category, listing_type);
ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own saved searches" ON public.saved_searches;
CREATE POLICY "Users manage own saved searches" ON public.saved_searches FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.is_active_user());
REVOKE ALL ON public.saved_searches FROM anon, authenticated;
GRANT SELECT, DELETE ON public.saved_searches TO authenticated;
GRANT INSERT (user_id, q, tokens, city, category, listing_type) ON public.saved_searches TO authenticated;

CREATE OR REPLACE FUNCTION public.limit_saved_searches() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF (SELECT count(*) FROM public.saved_searches WHERE user_id = NEW.user_id) >= 20 THEN
    RAISE EXCEPTION 'too_many_saved_searches' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS saved_searches_limit ON public.saved_searches;
CREATE TRIGGER saved_searches_limit BEFORE INSERT ON public.saved_searches FOR EACH ROW EXECUTE FUNCTION public.limit_saved_searches();

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'saved_search',
  listing_id UUID REFERENCES public.listings(id) ON DELETE CASCADE,
  saved_search_id UUID REFERENCES public.saved_searches(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id, kind)
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications (user_id, read_at, created_at DESC);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
REVOKE ALL ON public.notifications FROM anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;

-- When a listing goes live, notify the owners of matching saved searches (not the listing's owner).
CREATE OR REPLACE FUNCTION public.notify_saved_searches() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_text TEXT;
BEGIN
  IF NEW.status <> 'active' OR NEW.removed_by_admin THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'active' THEN RETURN NEW; END IF;
  v_text := lower(NEW.title || ' ' || COALESCE(NEW.description, '') || ' ' || COALESCE(NEW.exchange_for, ''));
  INSERT INTO public.notifications (user_id, kind, listing_id, saved_search_id)
  SELECT DISTINCT ON (s.user_id) s.user_id, 'saved_search', NEW.id, s.id
  FROM public.saved_searches s
  WHERE s.user_id <> NEW.owner_id
    AND (s.city = '' OR s.city = NEW.city_slug)
    AND (s.category = '' OR s.category = NEW.category_slug)
    AND (s.listing_type = '' OR s.listing_type = NEW.type::TEXT)
    AND NOT EXISTS (
      SELECT 1 FROM unnest(s.tokens) AS t(token)
      WHERE position(t.token IN v_text) = 0
    )
    AND (SELECT count(*) FROM public.notifications n WHERE n.user_id = s.user_id AND n.read_at IS NULL) < 50
  ORDER BY s.user_id, s.created_at
  ON CONFLICT (user_id, listing_id, kind) DO NOTHING;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS listings_notify_saved ON public.listings;
CREATE TRIGGER listings_notify_saved AFTER INSERT OR UPDATE OF status ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.notify_saved_searches();
