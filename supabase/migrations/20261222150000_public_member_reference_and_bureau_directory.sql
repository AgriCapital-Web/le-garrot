-- Vérification publique par identifiant humain GAR-00001, sans exposer l'UUID du membre.
CREATE OR REPLACE FUNCTION public.verifier_adhesion_public_par_numero(_numero text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT jsonb_build_object(
    'nom', concat_ws(' ', a.prenoms, a.nom),
    'numero', coalesce(nullif(a.numero, ''), a.reference),
    'statut', a.statut
  )
  FROM public.adhesions a
  WHERE upper(coalesce(nullif(a.numero, ''), a.reference, '')) = upper(trim(_numero))
    AND a.archive_at IS NULL AND a.statut IN ('active', 'attente_paiement') AND a.validation_statut = 'valide'
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.verifier_adhesion_public_par_numero(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verifier_adhesion_public_par_numero(text) TO anon, authenticated;



-- La photo de profil privée est lisible uniquement par le compte authentifié qui possède l'adhésion.
CREATE OR REPLACE FUNCTION public.photo_tuteur_profil_courant()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $function$
  SELECT d.object_key
  FROM public.adhesions a
  JOIN public.adhesion_documents d ON d.adhesion_id = a.id
  WHERE a.user_id = auth.uid() AND d.document_type = 'photo_tuteur'
  ORDER BY d.created_at DESC
  LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION public.photo_tuteur_profil_courant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.photo_tuteur_profil_courant() TO authenticated;

-- Réduit les données publiques de l'ancien identifiant UUID : aucune coordonnée personnelle n'est retournée.
CREATE OR REPLACE FUNCTION public.verifier_membre_public(_membre_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $function$
  SELECT jsonb_build_object(
    'id', m.id,
    'nom', concat_ws(' ', m.prenoms, m.nom),
    'numero', a.numero,
    'photo_key', photo.object_key
  )
  FROM public.membres m
  JOIN public.adhesions a ON a.id = m.adhesion_id
  LEFT JOIN LATERAL (
    SELECT d.object_key FROM public.adhesion_documents d
    WHERE d.adhesion_id = a.id AND (
      (d.membre_id = m.id AND d.document_type = 'photo_membre')
      OR (d.membre_id IS NULL AND d.document_type = 'photo_tuteur')
    )
    ORDER BY CASE WHEN d.membre_id = m.id AND d.document_type = 'photo_membre' THEN 0 ELSE 1 END, d.created_at DESC
    LIMIT 1
  ) photo ON true
  WHERE m.id = _membre_id AND m.statut = 'actif' AND a.validation_statut = 'valide'
  LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION public.verifier_membre_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verifier_membre_public(uuid) TO anon, authenticated;

-- Le message de bienvenue est réclamable une seule fois par compte membre, tous appareils confondus.
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS welcome_seen_at timestamptz;
CREATE OR REPLACE FUNCTION public.marquer_bienvenue_membre()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_user_id uuid := auth.uid(); v_updated integer := 0;
BEGIN
  IF v_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_roles ur WHERE ur.user_id = v_user_id AND ur.role::text = 'adherent'
  ) THEN RETURN false; END IF;
  UPDATE public.user_profiles SET welcome_seen_at = now(), updated_at = now()
  WHERE user_id = v_user_id AND welcome_seen_at IS NULL;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.marquer_bienvenue_membre() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marquer_bienvenue_membre() TO authenticated;

-- Répertoire minimal : uniquement les comptes ayant un rôle Bureau, jamais les adhérents/sous-tuteurs.
CREATE OR REPLACE FUNCTION public.lister_profils_garrot_comm()
RETURNS TABLE(user_id uuid, username text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p.user_id, coalesce(p.username, 'Membre du Bureau')
  FROM public.user_profiles p
  WHERE public.garrot_comm_can_access()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = p.user_id AND ur.role::text IN ('bureau', 'admin', 'super_admin')
    )
  ORDER BY lower(coalesce(p.username, ''));
$$;
REVOKE ALL ON FUNCTION public.lister_profils_garrot_comm() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lister_profils_garrot_comm() TO authenticated;
