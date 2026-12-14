-- Champs de validation et fiche PDF officielle.
ALTER TABLE public.adhesions
  ADD COLUMN IF NOT EXISTS validation_statut text NOT NULL DEFAULT 'en_attente',
  ADD COLUMN IF NOT EXISTS validation_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS valide_le timestamptz,
  ADD COLUMN IF NOT EXISTS valide_par uuid;
ALTER TABLE public.adhesions DROP CONSTRAINT IF EXISTS adhesions_validation_statut_check;
ALTER TABLE public.adhesions ADD CONSTRAINT adhesions_validation_statut_check
  CHECK (validation_statut IN ('en_attente','valide','refuse'));
ALTER TABLE public.adhesion_documents DROP CONSTRAINT IF EXISTS adhesion_documents_type_check;
ALTER TABLE public.adhesion_documents ADD CONSTRAINT adhesion_documents_type_check
  CHECK (document_type IN ('photo_tuteur','identite_tuteur_recto','identite_tuteur_verso','identite_membre_recto','identite_membre_verso','fiche_adhesion_pdf'));
CREATE OR REPLACE FUNCTION public.valider_adhesion(_adhesion_id uuid, _decision text, _note text DEFAULT ''::text, _object_key text DEFAULT NULL::text, _file_name text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$ BEGIN IF NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF; IF _decision NOT IN ('valide','refuse') THEN RAISE EXCEPTION 'Décision invalide.'; END IF; IF _decision='valide' AND (_object_key IS NULL OR _object_key NOT LIKE _adhesion_id::text || '/%' OR COALESCE(_file_name,'') NOT ILIKE '%.pdf') THEN RAISE EXCEPTION 'La fiche PDF officielle est obligatoire pour valider le dossier.'; END IF; UPDATE public.adhesions SET validation_statut=_decision,validation_note=COALESCE(_note,''),valide_le=CASE WHEN _decision='valide' THEN clock_timestamp() ELSE NULL END,valide_par=auth.uid() WHERE id=_adhesion_id AND validation_statut='en_attente'; IF NOT FOUND THEN RAISE EXCEPTION 'Adhésion introuvable ou déjà traitée.'; END IF; IF _decision='valide' THEN DELETE FROM public.adhesion_documents WHERE adhesion_id=_adhesion_id AND document_type='fiche_adhesion_pdf'; INSERT INTO public.adhesion_documents(adhesion_id,document_type,object_key,file_name,content_type) VALUES(_adhesion_id,'fiche_adhesion_pdf',_object_key,_file_name,'application/pdf'); END IF; END; $function$
;
