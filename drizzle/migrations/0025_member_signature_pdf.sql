-- LE GARROT 2.0 — permettre à un membre de compléter sa signature pour sa fiche PDF.
CREATE OR REPLACE FUNCTION public.enregistrer_signature_membre(
  _adhesion_id uuid,
  _object_key text,
  _file_name text,
  _content_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_tuteur_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.';
  END IF;

  IF _adhesion_id IS NULL
     OR COALESCE(_object_key, '') NOT LIKE _adhesion_id::text || '/%'
     OR COALESCE(_file_name, '') !~* '^signature-demandeur\.(png|jpe?g|webp)$'
     OR COALESCE(_content_type, '') NOT IN ('image/png', 'image/jpeg', 'image/webp') THEN
    RAISE EXCEPTION 'Fichier de signature invalide.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.adhesions a
    WHERE a.id = _adhesion_id
      AND a.user_id = auth.uid()
      AND a.archive_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Adhésion introuvable ou accès non autorisé.';
  END IF;

  SELECT m.id INTO v_tuteur_id
  FROM public.membres m
  WHERE m.adhesion_id = _adhesion_id
    AND m.lien = 'Tuteur'
  ORDER BY m.created_at
  LIMIT 1;

  IF v_tuteur_id IS NULL THEN
    RAISE EXCEPTION 'Adhérent principal introuvable.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.adhesion_documents d
    WHERE d.adhesion_id = _adhesion_id
      AND d.document_type = 'signature_demandeur'
  ) THEN
    RAISE EXCEPTION 'Une signature est déjà enregistrée pour ce dossier.';
  END IF;

  INSERT INTO public.adhesion_documents (
    adhesion_id, membre_id, document_type, object_key, file_name, content_type
  ) VALUES (
    _adhesion_id, v_tuteur_id, 'signature_demandeur', _object_key, _file_name, _content_type
  );
END;
$$;

REVOKE ALL ON FUNCTION public.enregistrer_signature_membre(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enregistrer_signature_membre(uuid, text, text, text) TO authenticated;
