-- Annonces nécrologiques visibles pendant sept jours après validation.
CREATE OR REPLACE FUNCTION public.lister_deces_annonces_publics()
RETURNS TABLE (
  id uuid,
  membre_id uuid,
  nom text,
  prenoms text,
  date_deces date,
  date_validation timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
WITH annonces AS (
  SELECT
    d.id,
    d.membre_id,
    m.nom,
    m.prenoms,
    d.date_deces,
    COALESCE(
      (
        SELECT MAX((h->>'date')::timestamptz)
        FROM jsonb_array_elements(COALESCE(d.historique, '[]'::jsonb)) h
        WHERE h->>'etape' = 'valide'
      ),
      d.created_at
    ) AS date_validation
  FROM public.dossiers d
  JOIN public.membres m ON m.id = d.membre_id
  WHERE d.etape IN ('valide', 'paye')
)
SELECT id, membre_id, nom, prenoms, date_deces, date_validation
FROM annonces
WHERE date_validation >= now() - interval '7 days'
ORDER BY date_validation DESC
LIMIT 20
$function$;

REVOKE ALL ON FUNCTION public.lister_deces_annonces_publics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lister_deces_annonces_publics() TO authenticated;

-- Autorise la récupération de la photo de profil d'un membre décédé uniquement
-- pendant les sept jours suivant la validation du dossier de décès.
CREATE OR REPLACE FUNCTION public.verifier_membre_public(_membre_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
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
  AND a.validation_statut = 'valide'
  AND (
    m.statut = 'actif'
    OR (
      m.statut = 'decede'
      AND EXISTS (
        SELECT 1
        FROM public.dossiers d
        WHERE d.membre_id = m.id
          AND d.etape IN ('valide', 'paye')
          AND COALESCE(
            (
              SELECT MAX((h->>'date')::timestamptz)
              FROM jsonb_array_elements(COALESCE(d.historique, '[]'::jsonb)) h
              WHERE h->>'etape' = 'valide'
            ),
            d.created_at
          ) >= now() - interval '7 days'
      )
    )
  )
LIMIT 1
$function$;
