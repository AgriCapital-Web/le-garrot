CREATE OR REPLACE FUNCTION public.mes_permissions()
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN ARRAY[]::text[]
    WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role::text='super_admin')
      THEN COALESCE((SELECT array_agg(permission_key ORDER BY permission_key) FROM public.app_permissions),ARRAY[]::text[])
    ELSE COALESCE((
      SELECT array_agg(DISTINCT rp.permission_key ORDER BY rp.permission_key)
      FROM public.user_role_assignments ura
      JOIN public.app_roles r ON r.id=ura.role_id AND r.active=true
      JOIN public.app_role_permissions rp ON rp.role_id=r.id
      WHERE ura.user_id=auth.uid()
    ),ARRAY[]::text[])
  END
$function$;
REVOKE ALL ON FUNCTION public.mes_permissions() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.mes_permissions() TO authenticated;
