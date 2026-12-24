-- LE GARROT — autoriser le super administrateur et tous les comptes Bureau actifs
-- à modifier leur propre profil, sans ouvrir l'accès aux profils d'autres utilisateurs.
CREATE OR REPLACE FUNCTION public.est_compte_bureau_courant()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.user_profiles p
      WHERE p.user_id = auth.uid()
        AND (
          p.is_active = true
          OR EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
              AND ur.role::text = 'super_admin'
          )
        )
    )
    AND (
      EXISTS (
        SELECT 1
        FROM public.user_role_assignments ura
        JOIN public.app_roles ar
          ON ar.id = ura.role_id AND ar.active = true
        WHERE ura.user_id = auth.uid()
          AND ar.role_key IN (
            'admin', 'bureau', 'communication', 'responsable_dossiers',
            'responsable_prets', 'secretaire', 'tresorier', 'auditeur',
            'super_admin'
          )
      )
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role::text IN ('admin', 'bureau', 'super_admin')
      )
    )
    AND (
      NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role::text = 'adherent'
      )
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role::text = 'super_admin'
      )
    );
$function$;

REVOKE ALL ON FUNCTION public.est_compte_bureau_courant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.est_compte_bureau_courant() TO authenticated;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bureau peut lire son propre profil" ON public.user_profiles;
CREATE POLICY "Bureau peut lire son propre profil"
ON public.user_profiles
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND public.est_compte_bureau_courant()
);

DROP POLICY IF EXISTS "Bureau peut modifier son profil" ON public.user_profiles;
CREATE POLICY "Bureau peut modifier son profil"
ON public.user_profiles
FOR UPDATE
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND public.est_compte_bureau_courant()
)
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND public.est_compte_bureau_courant()
);

GRANT SELECT ON public.user_profiles TO authenticated;
REVOKE UPDATE ON public.user_profiles FROM authenticated;
GRANT UPDATE (first_name, last_name, phone, avatar_url, residence_address, updated_at)
ON public.user_profiles TO authenticated;

-- Les fichiers de profil restent privés et cloisonnés par identifiant utilisateur.
DROP POLICY IF EXISTS "Bureau dépose sa propre photo de profil" ON storage.objects;
CREATE POLICY "Bureau dépose sa propre photo de profil"
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'documents-prives'
  AND name LIKE 'profils-bureau/' || (SELECT auth.uid())::text || '/%'
  AND public.est_compte_bureau_courant()
);

DROP POLICY IF EXISTS "Bureau lit sa propre photo de profil" ON storage.objects;
CREATE POLICY "Bureau lit sa propre photo de profil"
ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'documents-prives'
  AND name LIKE 'profils-bureau/' || (SELECT auth.uid())::text || '/%'
  AND public.est_compte_bureau_courant()
);

DROP POLICY IF EXISTS "Bureau supprime sa propre photo de profil" ON storage.objects;
CREATE POLICY "Bureau supprime sa propre photo de profil"
ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'documents-prives'
  AND name LIKE 'profils-bureau/' || (SELECT auth.uid())::text || '/%'
  AND public.est_compte_bureau_courant()
);
