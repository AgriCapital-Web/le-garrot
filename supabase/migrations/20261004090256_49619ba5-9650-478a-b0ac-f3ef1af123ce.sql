-- Table des souscripteurs
CREATE TABLE IF NOT EXISTS public.souscripteurs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_unique text UNIQUE,
  civilite text,
  nom text,
  prenoms text,
  nom_complet text,
  date_naissance date,
  lieu_naissance text,
  telephone text,
  whatsapp text,
  email text,
  domicile_residence text,
  type_piece text,
  numero_piece text,
  date_delivrance_piece date,
  photo_profil_url text,
  fichier_piece_url text,
  fichier_piece_recto_url text,
  fichier_piece_verso_url text,
  offre_id uuid REFERENCES public.offres(id),
  parcelle_id uuid REFERENCES public.parcelles(id),
  district_id uuid REFERENCES public.districts(id),
  region_id uuid REFERENCES public.regions(id),
  departement_id uuid REFERENCES public.departements(id),
  sous_prefecture_id uuid REFERENCES public.sous_prefectures(id),
  statut text NOT NULL DEFAULT 'en_attente',
  statut_global text NOT NULL DEFAULT 'en_attente',
  nombre_plantations integer NOT NULL DEFAULT 0,
  total_hectares numeric NOT NULL DEFAULT 0,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.souscripteurs TO authenticated;
GRANT ALL ON public.souscripteurs TO service_role;

ALTER TABLE public.souscripteurs ENABLE ROW LEVEL SECURITY;

CREATE POLICY souscripteurs_staff_select ON public.souscripteurs
  FOR SELECT TO authenticated USING (private.is_staff(auth.uid()));
CREATE POLICY souscripteurs_staff_insert ON public.souscripteurs
  FOR INSERT TO authenticated WITH CHECK (private.is_staff(auth.uid()));
CREATE POLICY souscripteurs_staff_update ON public.souscripteurs
  FOR UPDATE TO authenticated USING (private.is_staff(auth.uid())) WITH CHECK (private.is_staff(auth.uid()));
CREATE POLICY souscripteurs_admin_delete ON public.souscripteurs
  FOR DELETE TO authenticated USING (private.is_admin(auth.uid()));

-- Identifiant automatique SOU-XXXXXX
CREATE SEQUENCE IF NOT EXISTS public.souscripteur_seq;

CREATE OR REPLACE FUNCTION public.souscripteur_id_unique()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id_unique IS NULL THEN
    NEW.id_unique := 'SOU-' || lpad(nextval('public.souscripteur_seq')::text, 6, '0');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.souscripteur_id_unique() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_souscripteur_id_unique ON public.souscripteurs;
CREATE TRIGGER trg_souscripteur_id_unique
  BEFORE INSERT ON public.souscripteurs
  FOR EACH ROW EXECUTE FUNCTION public.souscripteur_id_unique();

-- Liens manquants vers les souscripteurs
ALTER TABLE public.plantations ADD COLUMN IF NOT EXISTS souscripteur_id uuid REFERENCES public.souscripteurs(id);
ALTER TABLE public.paiements ADD COLUMN IF NOT EXISTS souscripteur_id uuid REFERENCES public.souscripteurs(id);

-- Colonnes de prix manquantes sur les offres
ALTER TABLE public.offres ADD COLUMN IF NOT EXISTS montant_da_par_ha numeric;
ALTER TABLE public.offres ADD COLUMN IF NOT EXISTS montant_depot_initial_par_ha numeric;

-- Compteurs dénormalisés maintenus par trigger
CREATE OR REPLACE FUNCTION public.souscripteur_sync_compteurs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid := COALESCE(NEW.souscripteur_id, OLD.souscripteur_id);
BEGIN
  IF v_id IS NOT NULL THEN
    UPDATE public.souscripteurs s SET
      nombre_plantations = (SELECT count(*) FROM public.plantations p WHERE p.souscripteur_id = v_id),
      total_hectares = (SELECT COALESCE(sum(p.superficie_ha), 0) FROM public.plantations p WHERE p.souscripteur_id = v_id),
      updated_at = now()
    WHERE s.id = v_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.souscripteur_sync_compteurs() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_souscripteur_sync_compteurs ON public.plantations;
CREATE TRIGGER trg_souscripteur_sync_compteurs
  AFTER INSERT OR UPDATE OR DELETE ON public.plantations
  FOR EACH ROW EXECUTE FUNCTION public.souscripteur_sync_compteurs();