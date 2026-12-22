-- Give each authenticated Bureau account access to its own profile row only.
-- Column-level UPDATE keeps the self-service surface limited to avatar_url.
DROP POLICY IF EXISTS "Bureau peut lire son propre profil" ON public.user_profiles;
CREATE POLICY "Bureau peut lire son propre profil"
ON public.user_profiles
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id AND public.est_bureau());

DROP POLICY IF EXISTS "Bureau peut modifier sa propre photo" ON public.user_profiles;
CREATE POLICY "Bureau peut modifier sa propre photo"
ON public.user_profiles
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = user_id AND public.est_bureau())
WITH CHECK ((SELECT auth.uid()) = user_id AND public.est_bureau());

GRANT SELECT ON public.user_profiles TO authenticated;
REVOKE UPDATE ON public.user_profiles FROM authenticated;
GRANT UPDATE (avatar_url) ON public.user_profiles TO authenticated;
