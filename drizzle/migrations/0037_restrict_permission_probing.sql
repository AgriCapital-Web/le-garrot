-- 0037 : has_permission ne peut plus être utilisé pour sonder les droits d'un autre compte.
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL OR _user_id IS DISTINCT FROM auth.uid() OR _permission_key IS NULL THEN false
    WHEN EXISTS (SELECT 1 FROM public.user_profiles p WHERE p.user_id = auth.uid() AND p.is_active = false) THEN false
    WHEN EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role::text = 'super_admin') THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.user_role_assignments ura
      JOIN public.app_roles r ON r.id = ura.role_id AND r.active = true
      JOIN public.app_role_permissions rp ON rp.role_id = r.id
      WHERE ura.user_id = auth.uid() AND rp.permission_key = _permission_key
    )
  END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.has_permission(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid,text) TO authenticated;
