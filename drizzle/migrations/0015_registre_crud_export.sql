-- 0015 — Registre administratif, modifications tracées et exports sûrs
CREATE TABLE IF NOT EXISTS public.journal_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  acteur_id uuid NOT NULL,
  entite text NOT NULL,
  entite_id text NOT NULL,
  action text NOT NULL,
  motif text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS journal_operations_entite_idx ON public.journal_operations (entite, entite_id, created_at DESC);
CREATE INDEX IF NOT EXISTS journal_operations_acteur_idx ON public.journal_operations (acteur_id, created_at DESC);
ALTER TABLE public.journal_operations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS journal_operations_bureau_read ON public.journal_operations;
CREATE POLICY journal_operations_bureau_read ON public.journal_operations FOR SELECT TO authenticated USING (public.est_bureau());
GRANT SELECT ON public.journal_operations TO authenticated;

CREATE OR REPLACE FUNCTION public.modifier_adhesion_bureau(_adhesion_id uuid, _patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth'
AS $$
DECLARE v_keys text[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
  IF _patch IS NULL OR jsonb_typeof(_patch) <> 'object' OR _patch = '{}'::jsonb THEN RAISE EXCEPTION 'Aucune modification à enregistrer.'; END IF;
  SELECT array_agg(k.key) INTO v_keys FROM jsonb_object_keys(_patch) AS k(key);
  IF EXISTS (SELECT 1 FROM unnest(v_keys) AS k(key) WHERE k.key NOT IN (
    'nom','prenoms','telephone','whatsapp','email','adresse','commune','telephone_secondaire',
    'ayant_droit_nom','ayant_droit_filiation','ayant_droit_adresse','ayant_droit_whatsapp',
    'ayant_droit_secondaire','departement','pays_residence'
  )) THEN RAISE EXCEPTION 'Un champ non modifiable a été transmis.'; END IF;
  IF (_patch ? 'nom' AND length(trim(coalesce(_patch->>'nom',''))) = 0)
     OR (_patch ? 'prenoms' AND length(trim(coalesce(_patch->>'prenoms',''))) = 0)
     OR (_patch ? 'telephone' AND length(regexp_replace(coalesce(_patch->>'telephone',''),'\D','','g')) < 8)
     OR (_patch ? 'whatsapp' AND length(regexp_replace(coalesce(_patch->>'whatsapp',''),'\D','','g')) < 8)
     OR (_patch ? 'ayant_droit_nom' AND length(trim(coalesce(_patch->>'ayant_droit_nom',''))) = 0)
     OR (_patch ? 'ayant_droit_filiation' AND length(trim(coalesce(_patch->>'ayant_droit_filiation',''))) = 0)
     OR (_patch ? 'ayant_droit_adresse' AND length(trim(coalesce(_patch->>'ayant_droit_adresse',''))) = 0)
     OR (_patch ? 'ayant_droit_whatsapp' AND length(regexp_replace(coalesce(_patch->>'ayant_droit_whatsapp',''),'\D','','g')) < 8)
     OR (_patch ? 'email' AND coalesce(trim(_patch->>'email'),'') <> '' AND trim(_patch->>'email') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') THEN
    RAISE EXCEPTION 'Les coordonnées du tuteur et de l’ayant droit doivent rester complètes et valides.';
  END IF;
  UPDATE public.adhesions SET
    nom=CASE WHEN _patch ? 'nom' THEN trim(_patch->>'nom') ELSE nom END,
    prenoms=CASE WHEN _patch ? 'prenoms' THEN trim(_patch->>'prenoms') ELSE prenoms END,
    telephone=CASE WHEN _patch ? 'telephone' THEN trim(_patch->>'telephone') ELSE telephone END,
    whatsapp=CASE WHEN _patch ? 'whatsapp' THEN trim(_patch->>'whatsapp') ELSE whatsapp END,
    email=CASE WHEN _patch ? 'email' THEN nullif(trim(_patch->>'email'),'') ELSE email END,
    adresse=CASE WHEN _patch ? 'adresse' THEN trim(_patch->>'adresse') ELSE adresse END,
    commune=CASE WHEN _patch ? 'commune' THEN trim(_patch->>'commune') ELSE commune END,
    telephone_secondaire=CASE WHEN _patch ? 'telephone_secondaire' THEN trim(_patch->>'telephone_secondaire') ELSE telephone_secondaire END,
    ayant_droit_nom=CASE WHEN _patch ? 'ayant_droit_nom' THEN trim(_patch->>'ayant_droit_nom') ELSE ayant_droit_nom END,
    ayant_droit_filiation=CASE WHEN _patch ? 'ayant_droit_filiation' THEN trim(_patch->>'ayant_droit_filiation') ELSE ayant_droit_filiation END,
    ayant_droit_adresse=CASE WHEN _patch ? 'ayant_droit_adresse' THEN trim(_patch->>'ayant_droit_adresse') ELSE ayant_droit_adresse END,
    ayant_droit_whatsapp=CASE WHEN _patch ? 'ayant_droit_whatsapp' THEN trim(_patch->>'ayant_droit_whatsapp') ELSE ayant_droit_whatsapp END,
    ayant_droit_secondaire=CASE WHEN _patch ? 'ayant_droit_secondaire' THEN trim(_patch->>'ayant_droit_secondaire') ELSE ayant_droit_secondaire END,
    departement=CASE WHEN _patch ? 'departement' THEN trim(_patch->>'departement') ELSE departement END,
    pays_residence=CASE WHEN _patch ? 'pays_residence' THEN trim(_patch->>'pays_residence') ELSE pays_residence END
  WHERE id=_adhesion_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Adhésion introuvable.'; END IF;
  UPDATE public.membres SET nom=(SELECT nom FROM public.adhesions WHERE id=_adhesion_id),
    prenoms=(SELECT prenoms FROM public.adhesions WHERE id=_adhesion_id)
    WHERE adhesion_id=_adhesion_id AND lien='Tuteur';
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
    VALUES(auth.uid(),'adhesion',_adhesion_id::text,'modification','Mise à jour de la fiche adhérent',jsonb_build_object('champs',to_jsonb(v_keys)));
END;
$$;
GRANT EXECUTE ON FUNCTION public.modifier_adhesion_bureau(uuid,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.modifier_membre_bureau(
  _membre_id uuid,_nom text,_prenoms text,_type_piece text,_numero_piece text,_raison text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth'
AS $$
DECLARE v_membre public.membres; v_piece text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
  IF length(trim(coalesce(_raison,''))) < 3 THEN RAISE EXCEPTION 'Le motif de modification est obligatoire.'; END IF;
  IF length(trim(coalesce(_nom,'')))=0 OR length(trim(coalesce(_prenoms,'')))=0
     OR length(trim(coalesce(_numero_piece,'')))=0 OR _type_piece NOT IN ('cni','passeport','sejour','permis','autre') THEN
    RAISE EXCEPTION 'Les informations d’identité sont incomplètes.';
  END IF;
  v_piece:=regexp_replace(upper(_numero_piece),'[^A-Z0-9]','','g');
  IF length(v_piece)<4 THEN RAISE EXCEPTION 'Le numéro de pièce est invalide.'; END IF;
  SELECT * INTO v_membre FROM public.membres WHERE id=_membre_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre introuvable.'; END IF;
  IF v_membre.statut<>'actif' THEN RAISE EXCEPTION 'Seul un membre actif peut être modifié. Utilisez la procédure de remplacement ou de retrait.'; END IF;
  IF EXISTS (SELECT 1 FROM public.dossiers WHERE membre_id=_membre_id AND etape<>'refuse') THEN
    RAISE EXCEPTION 'Ce membre est lié à un dossier décès en cours ou validé. Modification bloquée.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.membres WHERE id<>_membre_id AND regexp_replace(upper(coalesce(numero_piece,'')),'[^A-Z0-9]','','g')=v_piece) THEN
    RAISE EXCEPTION 'Ce numéro de pièce est déjà associé à un autre membre.';
  END IF;
  UPDATE public.membres SET nom=trim(_nom),prenoms=trim(_prenoms),type_piece=_type_piece,
    numero_piece=trim(_numero_piece),cle_identite='piece|'||v_piece WHERE id=_membre_id;
  IF v_membre.lien='Tuteur' THEN
    UPDATE public.adhesions SET nom=trim(_nom),prenoms=trim(_prenoms),
      tuteur_type_piece=_type_piece,tuteur_numero_piece=trim(_numero_piece) WHERE id=v_membre.adhesion_id;
  END IF;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
    VALUES(auth.uid(),'membre',_membre_id::text,'modification',left(trim(_raison),500),
      jsonb_build_object('adhesion_id',v_membre.adhesion_id,'numero_piece_normalise',v_piece));
END;
$$;
GRANT EXECUTE ON FUNCTION public.modifier_membre_bureau(uuid,text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.restaurer_adhesion(_adhesion_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth'
AS $$
DECLARE v_adhesion public.adhesions;
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
  SELECT * INTO v_adhesion FROM public.adhesions WHERE id=_adhesion_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Adhésion introuvable.'; END IF;
  IF v_adhesion.statut<>'archivee' OR v_adhesion.validation_statut<>'en_attente' THEN
    RAISE EXCEPTION 'Seule une demande en attente archivée peut être restaurée.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.paiements WHERE adhesion_id=_adhesion_id)
     OR EXISTS (SELECT 1 FROM public.dossiers WHERE adhesion_id=_adhesion_id)
     OR EXISTS (SELECT 1 FROM public.prets WHERE adhesion_id=_adhesion_id) THEN
    RAISE EXCEPTION 'Ce dossier possède un historique. Restauration automatique impossible.';
  END IF;
  UPDATE public.adhesions SET statut='attente_paiement',archive_at=NULL,archive_par=NULL,motif_archive=NULL WHERE id=_adhesion_id;
  UPDATE public.membres SET statut='actif',retire_at=NULL,retire_par=NULL,motif_retrait=NULL
    WHERE adhesion_id=_adhesion_id AND statut='retire' AND motif_retrait LIKE 'Archivage du dossier :%';
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif)
    VALUES(auth.uid(),'adhesion',_adhesion_id::text,'restauration','Restauration d’une demande archivée');
  RETURN true;
END;
$$;
GRANT EXECUTE ON FUNCTION public.restaurer_adhesion(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.archiver_adhesion(_adhesion_id uuid, _raison text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth'
AS $$
DECLARE v_adhesion public.adhesions;
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
  IF length(trim(coalesce(_raison,''))) < 3 THEN RAISE EXCEPTION 'Le motif de l’archivage est obligatoire.'; END IF;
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
  UPDATE public.membres SET statut='retire',retire_at=now(),retire_par=auth.uid(),
    motif_retrait='Archivage du dossier : '||left(trim(_raison),450)
    WHERE adhesion_id=_adhesion_id AND statut='actif';
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif)
    VALUES(auth.uid(),'adhesion',_adhesion_id::text,'archivage',left(trim(_raison),500));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.retirer_membre(_membre_id uuid, _raison text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth'
AS $$
DECLARE v_membre public.membres; v_adhesion public.adhesions;
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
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
  UPDATE public.membres SET statut='retire',retire_at=now(),retire_par=auth.uid(),
    motif_retrait=left(trim(_raison),500) WHERE id=_membre_id;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
    VALUES(auth.uid(),'membre',_membre_id::text,'retrait',left(trim(_raison),500),
      jsonb_build_object('adhesion_id',v_membre.adhesion_id));
  RETURN true;
END;
$$;

ALTER TABLE public.prets DROP CONSTRAINT IF EXISTS prets_statut_check;
ALTER TABLE public.prets ADD CONSTRAINT prets_statut_check
  CHECK (statut = ANY (ARRAY['demande','approuve','refuse','solde','annule']));

CREATE OR REPLACE FUNCTION public.annuler_pret_bureau(_pret_id uuid, _raison text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth'
AS $$
DECLARE v_pret public.prets;
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
  IF length(trim(coalesce(_raison,'')))<3 THEN RAISE EXCEPTION 'Le motif d’annulation est obligatoire.'; END IF;
  SELECT * INTO v_pret FROM public.prets WHERE id=_pret_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande de prêt introuvable.'; END IF;
  IF v_pret.statut<>'demande' THEN RAISE EXCEPTION 'Seule une demande de prêt non traitée peut être annulée.'; END IF;
  IF EXISTS (SELECT 1 FROM public.paiements WHERE lie_a=_pret_id AND type='remboursement_pret') THEN
    RAISE EXCEPTION 'Ce prêt possède déjà un historique de remboursement.';
  END IF;
  UPDATE public.prets SET statut='annule' WHERE id=_pret_id;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
    VALUES(auth.uid(),'pret',_pret_id::text,'annulation',left(trim(_raison),500),
      jsonb_build_object('adhesion_id',v_pret.adhesion_id,'montant',v_pret.montant));
END;
$$;
GRANT EXECUTE ON FUNCTION public.annuler_pret_bureau(uuid,text) TO authenticated;
