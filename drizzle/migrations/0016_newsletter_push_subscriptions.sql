-- LE GARROT — newsletter et abonnements aux notifications push
-- Migration additive : aucune donnée membre existante n'est supprimée.
CREATE TABLE IF NOT EXISTS public.newsletter_abonnes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  source text NOT NULL DEFAULT 'site',
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif','desinscrit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_abonnes_email_unique ON public.newsletter_abonnes (lower(email));
ALTER TABLE public.newsletter_abonnes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS newsletter_inscription_publique ON public.newsletter_abonnes;
CREATE POLICY newsletter_inscription_publique ON public.newsletter_abonnes
  FOR INSERT TO anonymous, authenticated
  WITH CHECK (length(email) BETWEEN 6 AND 254 AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$' AND statut='actif');
DROP POLICY IF EXISTS newsletter_bureau_read ON public.newsletter_abonnes;
CREATE POLICY newsletter_bureau_read ON public.newsletter_abonnes
  FOR SELECT TO authenticated USING (public.est_bureau());
DROP POLICY IF EXISTS newsletter_bureau_update ON public.newsletter_abonnes;
CREATE POLICY newsletter_bureau_update ON public.newsletter_abonnes
  FOR UPDATE TO authenticated USING (public.est_bureau()) WITH CHECK (public.est_bureau());
GRANT INSERT ON public.newsletter_abonnes TO anonymous, authenticated;
GRANT SELECT, UPDATE ON public.newsletter_abonnes TO authenticated;

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  adhesion_id uuid REFERENCES public.adhesions(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif','expire')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, endpoint)
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_active_idx ON public.push_subscriptions(user_id) WHERE statut='actif';
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS push_subscription_owner_read ON public.push_subscriptions;
CREATE POLICY push_subscription_owner_read ON public.push_subscriptions
  FOR SELECT TO authenticated USING (user_id=auth.uid());
DROP POLICY IF EXISTS push_subscription_owner_insert ON public.push_subscriptions;
CREATE POLICY push_subscription_owner_insert ON public.push_subscriptions
  FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid());
DROP POLICY IF EXISTS push_subscription_owner_update ON public.push_subscriptions;
CREATE POLICY push_subscription_owner_update ON public.push_subscriptions
  FOR UPDATE TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
DROP POLICY IF EXISTS push_subscription_owner_delete ON public.push_subscriptions;
CREATE POLICY push_subscription_owner_delete ON public.push_subscriptions
  FOR DELETE TO authenticated USING (user_id=auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;

CREATE OR REPLACE FUNCTION public.push_set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER push_subscriptions_updated_at BEFORE UPDATE ON public.push_subscriptions
FOR EACH ROW EXECUTE FUNCTION public.push_set_updated_at();


-- Inscription publique sans exposer les adresses ni accorder de droit UPDATE anonyme.
CREATE OR REPLACE FUNCTION public.inscrire_newsletter(_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_email text := lower(trim(coalesce(_email,'')));
BEGIN
  IF length(v_email) NOT BETWEEN 6 AND 254 OR v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'Adresse e-mail invalide.';
  END IF;
  INSERT INTO public.newsletter_abonnes(email,source,statut)
  VALUES(v_email,'actualites','actif')
  ON CONFLICT (lower(email)) DO UPDATE SET statut='actif',updated_at=now();
END;
$$;
REVOKE ALL ON FUNCTION public.inscrire_newsletter(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inscrire_newsletter(text) TO anonymous, authenticated;
