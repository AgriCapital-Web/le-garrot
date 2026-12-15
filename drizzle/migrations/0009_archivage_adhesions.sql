-- Archivage réversible des dossiers et retrait contrôlé des personnes.
-- Aucune suppression physique : l'historique financier et documentaire est conservé.
ALTER TABLE public.adhesions
  ADD COLUMN IF NOT EXISTS archive_at timestamptz,
  ADD COLUMN IF NOT EXISTS archive_par uuid,
  ADD COLUMN IF NOT EXISTS motif_archive text;
ALTER TABLE public.membres
  ADD COLUMN IF NOT EXISTS retire_at timestamptz,
  ADD COLUMN IF NOT EXISTS retire_par uuid,
  ADD COLUMN IF NOT EXISTS motif_retrait text;

ALTER TABLE public.adhesions DROP CONSTRAINT IF EXISTS adhesions_statut_check;
ALTER TABLE public.adhesions ADD CONSTRAINT adhesions_statut_check
  CHECK (statut = ANY (ARRAY['attente_paiement'::text,'active'::text,'suspendue'::text,'archivee'::text]));
ALTER TABLE public.membres DROP CONSTRAINT IF EXISTS membres_statut_check;
ALTER TABLE public.membres ADD CONSTRAINT membres_statut_check
  CHECK (statut = ANY (ARRAY['actif'::text,'decede'::text,'remplace'::text,'retire'::text]));

CREATE INDEX IF NOT EXISTS adhesions_archive_at_idx ON public.adhesions (archive_at) WHERE archive_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS membres_retire_at_idx ON public.membres (retire_at) WHERE retire_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.archiver_adhesion(_adhesion_id uuid, _raison text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth
AS $fn$
DECLARE v_adhesion public.adhesions;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles
    WHERE user_id=auth.uid() AND role::text IN ('super_admin','admin','bureau')) THEN
    RAISE EXCEPTION 'Accès réservé au bureau.';
  END IF;
  IF length(trim(coalesce(_raison,''))) < 3 THEN RAISE EXCEPTION 'Le motif d’archivage est obligatoire.'; END IF;
  SELECT * INTO v_adhesion FROM public.adhesions WHERE id=_adhesion_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Adhésion introuvable.'; END IF;
  IF v_adhesion.statut='archivee' THEN RETURN true; END IF;
  IF v_adhesion.statut<>'attente_paiement' OR v_adhesion.validation_statut<>'en_attente' THEN
    RAISE EXCEPTION 'Seule une demande non validée et en attente de paiement peut être archivée.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.paiements WHERE adhesion_id=_adhesion_id)
     OR EXISTS (SELECT 1 FROM public.dossiers WHERE adhesion_id=_adhesion_id)
     OR EXISTS (SELECT 1 FROM public.prets WHERE adhesion_id=_adhesion_id) THEN
    RAISE EXCEPTION 'Ce dossier possède un historique financier ou administratif : archivage bloqué.';
  END IF;
  UPDATE public.adhesions SET statut='archivee',archive_at=now(),archive_par=auth.uid(),motif_archive=left(trim(_raison),500)
  WHERE id=_adhesion_id;
  UPDATE public.membres SET statut='retire',retire_at=now(),retire_par=auth.uid(),motif_retrait='Archivage du dossier : '||left(trim(_raison),450)
  WHERE adhesion_id=_adhesion_id AND statut='actif';
  RETURN true;
END
$fn$;

CREATE OR REPLACE FUNCTION public.retirer_membre(_membre_id uuid, _raison text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth
AS $fn$
DECLARE v_membre public.membres; v_adhesion public.adhesions;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles
    WHERE user_id=auth.uid() AND role::text IN ('super_admin','admin','bureau')) THEN
    RAISE EXCEPTION 'Accès réservé au bureau.';
  END IF;
  IF length(trim(coalesce(_raison,''))) < 3 THEN RAISE EXCEPTION 'Le motif du retrait est obligatoire.'; END IF;
  SELECT * INTO v_membre FROM public.membres WHERE id=_membre_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre introuvable.'; END IF;
  IF v_membre.statut='retire' THEN RETURN true; END IF;
  IF v_membre.lien='Tuteur' THEN RAISE EXCEPTION 'Le tuteur ne peut pas être retiré seul. Archivez le dossier complet si nécessaire.'; END IF;
  SELECT * INTO v_adhesion FROM public.adhesions WHERE id=v_membre.adhesion_id FOR UPDATE;
  IF v_adhesion.statut<>'attente_paiement' OR v_adhesion.validation_statut<>'en_attente' THEN
    RAISE EXCEPTION 'Un membre d’une adhésion validée doit suivre la procédure de remplacement.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.paiements WHERE adhesion_id=v_membre.adhesion_id)
     OR EXISTS (SELECT 1 FROM public.dossiers WHERE membre_id=_membre_id) THEN
    RAISE EXCEPTION 'Ce membre possède un historique : utilisez la procédure de remplacement.';
  END IF;
  UPDATE public.membres SET statut='retire',retire_at=now(),retire_par=auth.uid(),motif_retrait=left(trim(_raison),500)
  WHERE id=_membre_id;
  RETURN true;
END
$fn$;

REVOKE ALL ON FUNCTION public.archiver_adhesion(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archiver_adhesion(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.retirer_membre(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.retirer_membre(uuid,text) TO authenticated;
