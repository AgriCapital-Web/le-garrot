-- Inclure les rôles personnalisés dans le répertoire des comptes du bureau.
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
    COALESCE(array_agg(DISTINCT role_values.role_key) FILTER (WHERE role_values.role_key IS NOT NULL), ARRAY[]::text[]),
    COALESCE(bool_or(ur.force_password_change), false)
  FROM neon_auth."user" u
  LEFT JOIN public.user_profiles p ON p.user_id = u.id
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT ur2.role::text AS role_key
    FROM public.user_roles ur2
    WHERE ur2.user_id = u.id
    UNION
    SELECT r.role_key
    FROM public.user_role_assignments ura
    JOIN public.app_roles r ON r.id = ura.role_id AND r.active = true
    WHERE ura.user_id = u.id
  ) role_values ON true
  WHERE auth.uid() IS NOT NULL
    AND public.has_permission(auth.uid(), 'users.view')
  GROUP BY u.id, u.email, p.username
  ORDER BY lower(COALESCE(p.username, u.email))
$function$;
REVOKE ALL ON FUNCTION public.lister_comptes_bureau() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.lister_comptes_bureau() TO authenticated;
