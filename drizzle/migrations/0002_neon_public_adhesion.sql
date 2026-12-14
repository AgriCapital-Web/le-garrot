-- Public adhesion intake and private supporting documents.
-- Applied to Neon production on 2026-12-14; do not rerun manually.
ALTER TABLE public.adhesions ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.adhesions
  ADD COLUMN IF NOT EXISTS adresse text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS telephone_secondaire text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ayant_droit_nom text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ayant_droit_adresse text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ayant_droit_whatsapp text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ayant_droit_secondaire text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ayant_droit_email text,
  ADD COLUMN IF NOT EXISTS tuteur_type_piece text NOT NULL DEFAULT 'cni',
  ADD COLUMN IF NOT EXISTS tuteur_numero_piece text NOT NULL DEFAULT '';
ALTER TABLE public.membres
  ADD COLUMN IF NOT EXISTS type_piece text NOT NULL DEFAULT 'cni',
  ADD COLUMN IF NOT EXISTS numero_piece text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS public.adhesion_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  adhesion_id uuid NOT NULL REFERENCES public.adhesions(id) ON DELETE CASCADE,
  membre_id uuid NULL REFERENCES public.membres(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  object_key text NOT NULL,
  file_name text NOT NULL,
  content_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT adhesion_documents_type_check CHECK (document_type IN (
    'photo_tuteur','identite_tuteur_recto','identite_tuteur_verso',
    'identite_membre_recto','identite_membre_verso'
  ))
);
CREATE INDEX IF NOT EXISTS adhesion_documents_adhesion_idx ON public.adhesion_documents(adhesion_id);
ALTER TABLE public.adhesion_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS adhesion_documents_read ON public.adhesion_documents;
CREATE POLICY adhesion_documents_read ON public.adhesion_documents
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.adhesions a
    WHERE a.id = adhesion_id AND (a.user_id = auth.uid() OR public.est_bureau())
  ));
GRANT SELECT ON public.adhesion_documents TO authenticated;
CREATE TABLE IF NOT EXISTS public.adhesion_request_limits (
  ip_hash text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 1
);
ALTER TABLE public.adhesion_request_limits ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.adhesions
  ADD COLUMN IF NOT EXISTS tuteur_type_piece text NOT NULL DEFAULT 'cni',
  ADD COLUMN IF NOT EXISTS tuteur_numero_piece text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.creer_adhesion_publique(
  _id uuid, _tuteur jsonb, _membres jsonb, _ayant_droit jsonb, _documents jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE
  a public.adhesions;
  m jsonb;
  d jsonb;
  v_membre uuid;
  v_full text;
  v_nom text;
  v_prenoms text;
  v_date date;
  v_cle text;
BEGIN
  IF (_tuteur->>'formule') NOT IN ('individuelle','duo') THEN RAISE EXCEPTION 'Formule invalide'; END IF;
  IF (_tuteur->>'formule') = 'duo' AND jsonb_array_length(_membres) <> 2 THEN RAISE EXCEPTION 'Nombre de membres invalide'; END IF;
  IF (_tuteur->>'formule') = 'individuelle' AND jsonb_array_length(_membres) <> 1 THEN RAISE EXCEPTION 'Nombre de membres invalide'; END IF;
  IF length(trim(coalesce(_tuteur->>'nom',''))) = 0 OR length(trim(coalesce(_tuteur->>'prenoms',''))) = 0 OR length(trim(coalesce(_tuteur->>'whatsapp',''))) < 8 THEN RAISE EXCEPTION 'Coordonnées du tuteur invalides'; END IF;
  IF EXISTS(SELECT 1 FROM public.adhesions WHERE telephone=_tuteur->>'whatsapp' AND created_at > now()-interval '24 hours' AND statut='attente_paiement') THEN RAISE EXCEPTION 'Une demande récente existe déjà pour ce numéro'; END IF;
  INSERT INTO public.adhesions(id,user_id,nom,prenoms,telephone,whatsapp,email,commune,formule,adresse,telephone_secondaire,ayant_droit_nom,ayant_droit_adresse,ayant_droit_whatsapp,ayant_droit_secondaire,ayant_droit_email,tuteur_type_piece,tuteur_numero_piece)
  VALUES(_id,NULL,trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),_tuteur->>'whatsapp',_tuteur->>'whatsapp',nullif(_tuteur->>'email',''),coalesce(_tuteur->>'adresse',''),_tuteur->>'formule',coalesce(_tuteur->>'adresse',''),coalesce(_tuteur->>'secondaire',''),_ayant_droit->>'nomComplet',_ayant_droit->>'adresse',_ayant_droit->>'whatsapp',coalesce(_ayant_droit->>'secondaire',''),nullif(_ayant_droit->>'email',''),_tuteur->'identite'->>'typePiece',_tuteur->'identite'->>'numeroPiece')
  RETURNING * INTO a;
  FOR m IN SELECT value FROM jsonb_array_elements(_membres) LOOP
    v_full := trim(m->>'nomComplet');
    v_nom := split_part(v_full,' ',1);
    v_prenoms := nullif(trim(substr(v_full,length(v_nom)+1)),'');
    IF v_prenoms IS NULL THEN v_prenoms := v_nom; END IF;
    v_date := (m->>'dateNaissance')::date;
    IF v_date > current_date THEN RAISE EXCEPTION 'Date de naissance invalide'; END IF;
    v_cle := lower(trim(v_nom||'|'||v_prenoms||'|'||v_date::text));
    INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le)
    VALUES(_id,v_nom,v_prenoms,v_date,'Membre',v_cle,m->'identite'->>'typePiece',m->'identite'->>'numeroPiece',clock_timestamp(),clock_timestamp())
    RETURNING id INTO v_membre;
  END LOOP;
  FOR d IN SELECT value FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) LOOP
    v_membre := NULL;
    IF d->>'memberIndex' IS NOT NULL THEN
      SELECT id INTO v_membre FROM public.membres WHERE adhesion_id=_id ORDER BY inscrit_le,id OFFSET (d->>'memberIndex')::integer LIMIT 1;
    END IF;
    INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type)
    VALUES(_id,v_membre,d->>'type',d->>'key',d->>'fileName',d->>'contentType');
  END LOOP;
  RETURN jsonb_build_object('id',a.id,'numero',a.numero);
END
$fn$;
REVOKE ALL ON FUNCTION public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb) FROM public;
GRANT USAGE ON SCHEMA public TO anonymous;
GRANT EXECUTE ON FUNCTION public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb) TO anonymous, authenticated;
