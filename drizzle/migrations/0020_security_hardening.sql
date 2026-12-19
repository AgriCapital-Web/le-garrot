-- Durcissement des accès internes.
-- Le compteur de références et la préparation des notifications ne sont pas des API publiques.

ALTER TABLE public.adhesion_numero_counter ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.adhesion_numero_counter FROM PUBLIC, anonymous, authenticated;

REVOKE ALL PRIVILEGES ON FUNCTION public.preparer_notifications_carence() FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.preparer_notifications_carence() TO neondb_owner;

-- Le cron Vercel utilise le rôle propriétaire Neon via DATABASE_URL ; les rôles applicatifs ne peuvent plus
-- déclencher eux-mêmes la préparation globale des notifications.
-- Le compteur est manipulé uniquement par la fonction SECURITY DEFINER dédiée.

ALTER FUNCTION public.prochain_numero_adhesion() SET search_path TO public, pg_temp;
ALTER FUNCTION public.preparer_notifications_carence() SET search_path TO public, pg_temp;

COMMENT ON TABLE public.adhesion_numero_counter IS
  'Compteur interne des références d’adhésion - accès réservé aux fonctions SECURITY DEFINER.';


-- La vérification publique d’un membre ne doit jamais révéler son téléphone ni son adresse.
CREATE OR REPLACE FUNCTION public.verifier_membre_public(_membre_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT jsonb_build_object(
    'id', m.id,
    'nom', concat_ws(' ', m.prenoms, m.nom),
    'numero', a.numero,
    'telephone', 'Coordonnées confidentielles',
    'adresse', 'Non communiquée',
    'photo_key', photo.object_key
  )
  FROM public.membres m
  JOIN public.adhesions a ON a.id = m.adhesion_id
  LEFT JOIN LATERAL (
    SELECT object_key
    FROM public.adhesion_documents
    WHERE adhesion_id = a.id
      AND (
        (membre_id = m.id AND document_type IN ('photo_tuteur', 'photo_membre'))
        OR (membre_id IS NULL AND document_type = 'photo_tuteur')
      )
    ORDER BY CASE WHEN membre_id = m.id THEN 0 ELSE 1 END, created_at DESC
    LIMIT 1
  ) photo ON true
  WHERE m.id = _membre_id
    AND m.statut = 'actif'
    AND a.validation_statut = 'valide'
  LIMIT 1
$function$;
