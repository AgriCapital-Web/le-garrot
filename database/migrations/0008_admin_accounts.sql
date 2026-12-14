-- Appliquée sur la branche Neon production le 14 décembre 2026.
-- Répertoire sécurisé des comptes et révocation de l'accès bureau.
CREATE OR REPLACE FUNCTION public.lister_comptes_bureau()
RETURNS TABLE (
  user_id uuid,
  email text,
  username text,
  roles text[],
  force_password_change boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
  SELECT
    u.id,
    u.email,
    COALESCE(p.username, ''),
    COALESCE(array_agg(DISTINCT ur.role::text) FILTER (WHERE ur.role IS NOT NULL), ARRAY[]::text[]),
    COALESCE(bool_or(ur.force_password_change), false)
  FROM neon_auth."user" u
  LEFT JOIN public.user_profiles p ON p.user_id = u.id
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id
  WHERE auth.uid() IS NOT NULL
    AND public.has_role(auth.uid(), 'super_admin')
  GROUP BY u.id, u.email, p.username
  ORDER BY lower(COALESCE(p.username, u.email))
$function$;
REVOKE ALL ON FUNCTION public.lister_comptes_bureau() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.lister_comptes_bureau() TO authenticated;

CREATE OR REPLACE FUNCTION public.retirer_acces_bureau(_email text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
  WITH cible AS (
    SELECT u.id
    FROM neon_auth."user" u
    WHERE lower(u.email) = lower(trim(_email))
      AND auth.uid() IS NOT NULL
      AND public.has_role(auth.uid(), 'super_admin')
  ),
  suppression AS (
    DELETE FROM public.user_roles ur
    USING cible
    WHERE ur.user_id = cible.id
      AND ur.role = 'bureau'
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM suppression)
$function$;
REVOKE ALL ON FUNCTION public.retirer_acces_bureau(text) FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.retirer_acces_bureau(text) TO authenticated;
