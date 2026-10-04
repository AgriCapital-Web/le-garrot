CREATE TABLE public.agriplan_offre (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code text NOT NULL UNIQUE DEFAULT 'agriplan',
  nom text NOT NULL DEFAULT 'AgriPlan',
  description text,
  prix_total numeric NOT NULL DEFAULT 350000,
  montant_mise_en_place numeric NOT NULL DEFAULT 230000,
  montant_accompagnement_periode numeric NOT NULL DEFAULT 10000,
  periodicite_accompagnement text NOT NULL DEFAULT 'trimestriel',
  nb_periodes_accompagnement integer NOT NULL DEFAULT 12,
  duree_mois integer NOT NULL DEFAULT 36,
  tranches jsonb NOT NULL DEFAULT '[]'::jsonb,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.agriplan_offre TO authenticated;
GRANT ALL ON public.agriplan_offre TO service_role;
ALTER TABLE public.agriplan_offre ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read agriplan_offre" ON public.agriplan_offre FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
CREATE POLICY "admins update agriplan_offre" ON public.agriplan_offre FOR UPDATE TO authenticated USING (private.is_admin(auth.uid())) WITH CHECK (private.is_admin(auth.uid()));

INSERT INTO public.agriplan_offre (code, nom, description, prix_total, montant_mise_en_place, montant_accompagnement_periode, periodicite_accompagnement, nb_periodes_accompagnement, duree_mois, tranches)
VALUES ('agriplan', 'AgriPlan', 'Offre unique AgriPlan', 350000, 230000, 10000, 'trimestriel', 12, 36,
  '[{"numero":1,"libelle":"Acompte","montant":50000,"declencheur":"À la commande"},{"numero":2,"libelle":"Mise en œuvre","montant":80000,"declencheur":"Après piquetage / avant mobilisation"},{"numero":3,"libelle":"Paiement intermédiaire","montant":50000,"declencheur":"Échéance suivante"},{"numero":4,"libelle":"Solde de mise en place","montant":50000,"declencheur":"Dernière échéance"}]'::jsonb)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE public.agriplan_leads (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nom_complet text NOT NULL,
  telephone text NOT NULL,
  whatsapp text,
  region_id uuid REFERENCES public.regions(id),
  sous_prefecture_id uuid REFERENCES public.sous_prefectures(id),
  localite text,
  localisation text,
  commentaire text,
  statut text NOT NULL DEFAULT 'nouveau',
  assigned_to uuid,
  nb_relances integer NOT NULL DEFAULT 0,
  derniere_relance_at timestamptz,
  prochaine_relance_at timestamptz,
  converti_client_id uuid,
  converti_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_leads TO authenticated;
GRANT ALL ON public.agriplan_leads TO service_role;
ALTER TABLE public.agriplan_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_leads" ON public.agriplan_leads FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE TABLE public.agriplan_lead_relances (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id uuid NOT NULL REFERENCES public.agriplan_leads(id) ON DELETE CASCADE,
  commercial_id uuid,
  canal text NOT NULL DEFAULT 'appel',
  resultat text,
  commentaire text,
  prochaine_relance date,
  date_relance timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_lead_relances TO authenticated;
GRANT ALL ON public.agriplan_lead_relances TO service_role;
ALTER TABLE public.agriplan_lead_relances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_lead_relances" ON public.agriplan_lead_relances FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.agriplan_lead_relance_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.agriplan_leads
  SET nb_relances = nb_relances + 1,
      derniere_relance_at = NEW.date_relance,
      prochaine_relance_at = NEW.prochaine_relance,
      updated_at = now()
  WHERE id = NEW.lead_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_agriplan_lead_relance AFTER INSERT ON public.agriplan_lead_relances
  FOR EACH ROW EXECUTE FUNCTION public.agriplan_lead_relance_sync();

CREATE TABLE public.agriplan_clients (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  numero_client text UNIQUE,
  lead_id uuid REFERENCES public.agriplan_leads(id),
  nom_complet text NOT NULL,
  telephone text NOT NULL,
  whatsapp text,
  email text,
  region_id uuid REFERENCES public.regions(id),
  sous_prefecture_id uuid REFERENCES public.sous_prefectures(id),
  localite text,
  contact_nom text,
  contact_telephone text,
  type_piece text,
  numero_piece text,
  piece_identite_url text,
  contrat_url text,
  notes text,
  statut_dossier text NOT NULL DEFAULT 'vente_enregistree',
  statut text NOT NULL DEFAULT 'actif',
  archived_at timestamptz,
  archived_by uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_clients TO authenticated;
GRANT ALL ON public.agriplan_clients TO service_role;
ALTER TABLE public.agriplan_clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_clients" ON public.agriplan_clients FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.agriplan_client_numero() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.numero_client IS NULL THEN
    NEW.numero_client := 'AGP-' || lpad(nextval('public.agriplan_client_seq')::text, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;
CREATE SEQUENCE IF NOT EXISTS public.agriplan_client_seq;
CREATE TRIGGER trg_agriplan_client_numero BEFORE INSERT ON public.agriplan_clients
  FOR EACH ROW EXECUTE FUNCTION public.agriplan_client_numero();

CREATE TABLE public.agriplan_ventes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reference text UNIQUE,
  client_id uuid NOT NULL REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  offre_id uuid REFERENCES public.agriplan_offre(id),
  superficie_ha numeric NOT NULL DEFAULT 1,
  champ_region_id uuid REFERENCES public.regions(id),
  champ_sous_prefecture_id uuid REFERENCES public.sous_prefectures(id),
  champ_localite text,
  montant_total numeric NOT NULL DEFAULT 0,
  montant_mise_en_place numeric NOT NULL DEFAULT 0,
  montant_accompagnement numeric NOT NULL DEFAULT 0,
  total_paye numeric NOT NULL DEFAULT 0,
  solde numeric NOT NULL DEFAULT 0,
  statut text NOT NULL DEFAULT 'en_cours',
  contrat_url text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_ventes TO authenticated;
GRANT ALL ON public.agriplan_ventes TO service_role;
ALTER TABLE public.agriplan_ventes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_ventes" ON public.agriplan_ventes FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE SEQUENCE IF NOT EXISTS public.agriplan_vente_seq;
CREATE OR REPLACE FUNCTION public.agriplan_vente_reference() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.reference IS NULL THEN
    NEW.reference := 'VTE-AGP-' || lpad(nextval('public.agriplan_vente_seq')::text, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_agriplan_vente_reference BEFORE INSERT ON public.agriplan_ventes
  FOR EACH ROW EXECUTE FUNCTION public.agriplan_vente_reference();

CREATE TABLE public.agriplan_echeances (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vente_id uuid NOT NULL REFERENCES public.agriplan_ventes(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  numero_echeance integer NOT NULL,
  type text NOT NULL DEFAULT 'mise_en_place',
  libelle text NOT NULL,
  declencheur text,
  date_echeance date,
  montant numeric NOT NULL DEFAULT 0,
  montant_paye numeric NOT NULL DEFAULT 0,
  statut text NOT NULL DEFAULT 'a_venir',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_echeances TO authenticated;
GRANT ALL ON public.agriplan_echeances TO service_role;
ALTER TABLE public.agriplan_echeances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_echeances" ON public.agriplan_echeances FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE TABLE public.agriplan_plantations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nom text,
  numero integer,
  client_id uuid NOT NULL REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  vente_id uuid REFERENCES public.agriplan_ventes(id),
  region_id uuid REFERENCES public.regions(id),
  sous_prefecture_id uuid REFERENCES public.sous_prefectures(id),
  localite text,
  superficie_ha numeric,
  variete text,
  date_plantation date,
  statut text NOT NULL DEFAULT 'en_preparation',
  derniere_visite date,
  prochaine_visite date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_plantations TO authenticated;
GRANT ALL ON public.agriplan_plantations TO service_role;
ALTER TABLE public.agriplan_plantations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_plantations" ON public.agriplan_plantations FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.agriplan_plantation_nom() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NEW.numero IS NULL THEN
    SELECT COALESCE(MAX(numero), 0) + 1 INTO n FROM public.agriplan_plantations WHERE client_id = NEW.client_id;
    NEW.numero := n;
  END IF;
  IF NEW.nom IS NULL THEN
    NEW.nom := 'Plantation ' || NEW.numero;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_agriplan_plantation_nom BEFORE INSERT ON public.agriplan_plantations
  FOR EACH ROW EXECUTE FUNCTION public.agriplan_plantation_nom();

CREATE TABLE public.agriplan_visites (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  numero_visite integer,
  client_id uuid NOT NULL REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  plantation_id uuid REFERENCES public.agriplan_plantations(id) ON DELETE SET NULL,
  technicien_id uuid,
  technicien_nom text,
  date_prevue date,
  date_visite date,
  type_visite text NOT NULL DEFAULT 'suivi',
  statut text NOT NULL DEFAULT 'planifiee',
  observations text,
  etat_plantation text,
  travaux_realises text,
  recommandations text,
  intrants text,
  quantites text,
  prochaine_intervention text,
  date_prochaine_intervention date,
  photos text[] NOT NULL DEFAULT '{}',
  videos text[] NOT NULL DEFAULT '{}',
  publie boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_visites TO authenticated;
GRANT ALL ON public.agriplan_visites TO service_role;
ALTER TABLE public.agriplan_visites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_visites" ON public.agriplan_visites FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.agriplan_visite_numero() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NEW.numero_visite IS NULL THEN
    SELECT COALESCE(MAX(numero_visite), 0) + 1 INTO n FROM public.agriplan_visites WHERE client_id = NEW.client_id;
    NEW.numero_visite := n;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_agriplan_visite_numero BEFORE INSERT ON public.agriplan_visites
  FOR EACH ROW EXECUTE FUNCTION public.agriplan_visite_numero();

CREATE TABLE public.agriplan_documents (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  type_document text NOT NULL DEFAULT 'autre',
  nom text NOT NULL,
  fichier_url text NOT NULL,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_documents TO authenticated;
GRANT ALL ON public.agriplan_documents TO service_role;
ALTER TABLE public.agriplan_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_documents" ON public.agriplan_documents FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE TABLE public.agriplan_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  auteur_user_id uuid,
  auteur_type text NOT NULL DEFAULT 'interne',
  auteur_nom text,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_messages TO authenticated;
GRANT ALL ON public.agriplan_messages TO service_role;
ALTER TABLE public.agriplan_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_messages" ON public.agriplan_messages FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));

CREATE TABLE public.agriplan_evenements (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id uuid REFERENCES public.agriplan_clients(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.agriplan_leads(id) ON DELETE SET NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  details text,
  acteur_id uuid,
  visible_client boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agriplan_evenements TO authenticated;
GRANT ALL ON public.agriplan_evenements TO service_role;
ALTER TABLE public.agriplan_evenements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage agriplan_evenements" ON public.agriplan_evenements FOR ALL TO authenticated
  USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));