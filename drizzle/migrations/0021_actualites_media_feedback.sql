-- LE GARROT 2.0 — médias éditoriaux et retours visiteurs
-- Les fichiers restent dans le stockage de médias. Neon ne conserve que leurs URL.
ALTER TABLE public.actualites
  ADD COLUMN IF NOT EXISTS media_diaporama jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.actualites
  DROP CONSTRAINT IF EXISTS actualites_media_diaporama_array;
ALTER TABLE public.actualites
  ADD CONSTRAINT actualites_media_diaporama_array
  CHECK (jsonb_typeof(media_diaporama) = 'array' AND jsonb_array_length(media_diaporama) <= 10);

-- Aucun nom, téléphone ou e-mail n'est demandé par le questionnaire.
CREATE TABLE IF NOT EXISTS public.avis_visiteurs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type_visiteur text NOT NULL CHECK (type_visiteur IN ('membre','non_membre','ancien_membre','ne_sait_pas')),
  reponses jsonb NOT NULL CHECK (jsonb_typeof(reponses) = 'object' AND octet_length(reponses::text) <= 12000),
  version_questionnaire text NOT NULL DEFAULT '1.0',
  page_source text NOT NULL DEFAULT '/',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS avis_visiteurs_created_at_idx ON public.avis_visiteurs(created_at DESC);
ALTER TABLE public.avis_visiteurs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS avis_visiteurs_public_insert ON public.avis_visiteurs;
CREATE POLICY avis_visiteurs_public_insert ON public.avis_visiteurs
  FOR INSERT TO anonymous, authenticated
  WITH CHECK (
    type_visiteur IN ('membre','non_membre','ancien_membre','ne_sait_pas')
    AND jsonb_typeof(reponses) = 'object'
    AND octet_length(reponses::text) <= 12000
  );
DROP POLICY IF EXISTS avis_visiteurs_bureau_read ON public.avis_visiteurs;
CREATE POLICY avis_visiteurs_bureau_read ON public.avis_visiteurs
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'feedback.view'));
GRANT INSERT ON public.avis_visiteurs TO anonymous, authenticated;
GRANT SELECT ON public.avis_visiteurs TO authenticated;
INSERT INTO public.app_permissions(permission_key,module,label,description)
VALUES ('feedback.view','feedback','Consulter les avis visiteurs','Consulter les réponses et les indicateurs du questionnaire LE GARROT 2.0')
ON CONFLICT (permission_key) DO NOTHING;
INSERT INTO public.app_role_permissions(role_id,permission_key)
SELECT r.id,'feedback.view'
FROM public.app_roles r
WHERE r.active = true AND r.role_key <> 'adherent'
ON CONFLICT (role_id,permission_key) DO NOTHING;
