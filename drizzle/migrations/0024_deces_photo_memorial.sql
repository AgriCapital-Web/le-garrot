-- LE GARROT 2.0 — photographie des annonces de décès et affichage limité à 7 jours
ALTER TABLE public.dossiers ADD COLUMN IF NOT EXISTS photo_key text;
CREATE INDEX IF NOT EXISTS dossiers_deces_valides_recents_idx ON public.dossiers(etape, created_at DESC) WHERE etape IN ('valide','paye');
CREATE OR REPLACE FUNCTION public.photo_deces_publique(_dossier_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=pg_catalog,public
AS $$
  SELECT d.photo_key
  FROM public.dossiers d
  WHERE d.id=_dossier_id
    AND d.etape IN ('valide','paye')
    AND d.photo_key IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND COALESCE(
      (SELECT MAX((h->>'date')::timestamptz)
       FROM jsonb_array_elements(COALESCE(d.historique,'[]'::jsonb)) h
       WHERE h->>'etape'='valide'),
      d.created_at
    ) >= now()-interval '7 days'
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.photo_deces_publique(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.photo_deces_publique(uuid) TO authenticated;
