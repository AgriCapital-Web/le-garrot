-- Compatibilité des comptes bureau historiques avec le nouveau modèle RBAC.
INSERT INTO public.app_roles(role_key,name,description,system_role)
VALUES('bureau','Bureau (historique)','Rôle de transition pour les comptes bureau historiques. À remplacer par un rôle métier adapté.',true)
ON CONFLICT(role_key) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,system_role=true;

INSERT INTO public.app_role_permissions(role_id,permission_key)
SELECT bureau_role.id,admin_permission.permission_key
FROM public.app_roles bureau_role
JOIN public.app_roles admin_role ON admin_role.role_key='admin'
JOIN public.app_role_permissions admin_permission ON admin_permission.role_id=admin_role.id
WHERE bureau_role.role_key='bureau'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_role_assignments(user_id,role_id)
SELECT ur.user_id,r.id
FROM public.user_roles ur
JOIN public.app_roles r ON r.role_key=ur.role::text
WHERE ur.role::text='bureau'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.retirer_role_personnalise(_user_id uuid,_role_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'users.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante pour gérer les utilisateurs';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Le rôle super administrateur ne peut pas être retiré ici';
  END IF;
  DELETE FROM public.user_role_assignments WHERE user_id=_user_id AND role_id=_role_id;
  -- Retirer le rôle technique de porte d'entrée si le compte n'a plus aucun rôle métier.
  DELETE FROM public.user_roles
  WHERE user_id=_user_id AND role::text='bureau'
    AND NOT EXISTS (SELECT 1 FROM public.user_role_assignments WHERE user_id=_user_id)
    AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text IN ('super_admin','admin'));
END
$function$;
REVOKE ALL ON FUNCTION public.retirer_role_personnalise(uuid,uuid) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.retirer_role_personnalise(uuid,uuid) TO authenticated;
