-- LE GARROT — profil Bureau complet et droits strictement limités au compte connecté.
-- Les adhérents et les sous-tuteurs ne deviennent jamais des comptes Bureau via cette migration.

CREATE OR REPLACE FUNCTION public.est_compte_bureau_courant()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND (
      EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role::text IN ('bureau', 'admin', 'super_admin')
      )
      OR EXISTS (
        SELECT 1
        FROM public.user_role_assignments ura
        JOIN public.app_roles ar ON ar.id = ura.role_id AND ar.active = true
        WHERE ura.user_id = auth.uid()
          AND ar.role_key <> 'super_admin'
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::text = 'adherent'
    );
$function$;

REVOKE ALL ON FUNCTION public.est_compte_bureau_courant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.est_compte_bureau_courant() TO authenticated;

DROP POLICY IF EXISTS "Bureau peut modifier sa propre photo" ON public.user_profiles;
DROP POLICY IF EXISTS "Bureau peut modifier son profil" ON public.user_profiles;
CREATE POLICY "Bureau peut modifier son profil"
ON public.user_profiles
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()) AND public.est_compte_bureau_courant())
WITH CHECK (user_id = (SELECT auth.uid()) AND public.est_compte_bureau_courant());

REVOKE UPDATE ON public.user_profiles FROM authenticated;
REVOKE UPDATE (avatar_url) ON public.user_profiles FROM authenticated;
GRANT UPDATE (first_name, last_name, phone, avatar_url, residence_address, updated_at)
ON public.user_profiles TO authenticated;

DROP POLICY IF EXISTS "Bureau dépose sa propre photo de profil" ON storage.objects;
CREATE POLICY "Bureau dépose sa propre photo de profil"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'documents-prives'
  AND name LIKE 'profils-bureau/' || (SELECT auth.uid())::text || '/%'
  AND public.est_compte_bureau_courant()
);

DROP POLICY IF EXISTS "Bureau lit sa propre photo de profil" ON storage.objects;
CREATE POLICY "Bureau lit sa propre photo de profil"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'documents-prives'
  AND name LIKE 'profils-bureau/' || (SELECT auth.uid())::text || '/%'
  AND public.est_compte_bureau_courant()
);

DROP POLICY IF EXISTS "Bureau supprime sa propre photo de profil" ON storage.objects;
CREATE POLICY "Bureau supprime sa propre photo de profil"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'documents-prives'
  AND name LIKE 'profils-bureau/' || (SELECT auth.uid())::text || '/%'
  AND public.est_compte_bureau_courant()
);
