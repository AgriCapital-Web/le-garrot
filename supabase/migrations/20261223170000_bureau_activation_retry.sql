-- Un compte Bureau non encore activé doit toujours pouvoir reprendre le changement obligatoire
-- de mot de passe, même si sa première connexion a été interrompue.
CREATE OR REPLACE FUNCTION public.verifier_connexion_bureau()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','auth','pg_temp'
AS $function$
DECLARE
  p public.user_profiles%ROWTYPE;
  v_force_password_change boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('allowed',false,'reason','session_missing'); END IF;
  SELECT * INTO p FROM public.user_profiles WHERE user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed',public.has_role(auth.uid(),'super_admin'),'needs_activation',false,'reason','account_not_found');
  END IF;
  IF p.is_active THEN RETURN jsonb_build_object('allowed',true,'needs_activation',false); END IF;
  SELECT COALESCE(bool_or(ur.force_password_change),false) INTO v_force_password_change
  FROM public.user_roles ur WHERE ur.user_id=auth.uid() AND ur.role::text IN ('bureau','admin');
  IF v_force_password_change THEN
    UPDATE public.user_profiles SET temporary_password_used_at=COALESCE(temporary_password_used_at,now()),
      temporary_password_expires_at=NULL,updated_at=now() WHERE user_id=auth.uid();
    RETURN jsonb_build_object('allowed',true,'needs_activation',true);
  END IF;
  RETURN jsonb_build_object('allowed',false,'reason','account_inactive');
END
$function$;
REVOKE ALL ON FUNCTION public.verifier_connexion_bureau() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.verifier_connexion_bureau() TO authenticated;
