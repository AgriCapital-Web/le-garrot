-- L'attribution remplace le rôle métier actif du compte afin d'éviter le cumul involontaire de privilèges.
CREATE OR REPLACE FUNCTION public.attribuer_role_personnalise(_user_id uuid,_role_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'users.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante pour gérer les utilisateurs';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.app_roles WHERE id=_role_id AND active=true AND role_key<>'super_admin') THEN
    RAISE EXCEPTION 'Rôle introuvable, désactivé ou réservé au super administrateur';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Le rôle super administrateur ne peut pas être modifié ici';
  END IF;
  DELETE FROM public.user_role_assignments WHERE user_id=_user_id;
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by)
  VALUES(_user_id,_role_id,auth.uid());
  INSERT INTO public.user_roles(user_id,role)
  SELECT _user_id,'bureau'::public.app_role
  WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text IN ('super_admin','admin','bureau'));
END
$function$;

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
    SELECT r.role_key
    FROM public.user_role_assignments ura
    JOIN public.app_roles r ON r.id = ura.role_id AND r.active = true
    WHERE ura.user_id = u.id
    UNION
    SELECT 'super_admin'::text
    FROM public.user_roles ur2
    WHERE ur2.user_id = u.id AND ur2.role::text = 'super_admin'
  ) role_values ON true
  WHERE auth.uid() IS NOT NULL
    AND public.has_permission(auth.uid(), 'users.view')
  GROUP BY u.id, u.email, p.username
  ORDER BY lower(COALESCE(p.username, u.email))
$function$;

REVOKE ALL ON FUNCTION public.attribuer_role_personnalise(uuid,uuid) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.attribuer_role_personnalise(uuid,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.lister_comptes_bureau() FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.lister_comptes_bureau() TO authenticated;
