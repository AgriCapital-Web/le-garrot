-- LE GARROT: liens d'invitation/récupération et accès BE sans expiration du mot de passe initial.
UPDATE public.user_profiles p
SET temporary_password_expires_at = NULL, updated_at = now()
WHERE p.is_active = false AND p.temporary_password_used_at IS NULL
  AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.user_id AND ur.role::text IN ('bureau','admin') AND ur.force_password_change = true);
CREATE OR REPLACE FUNCTION public.verifier_connexion_bureau()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth','pg_temp'
AS $function$
DECLARE p public.user_profiles%ROWTYPE; v_force_password_change boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('allowed',false,'reason','session_missing'); END IF;
  SELECT * INTO p FROM public.user_profiles WHERE user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('allowed',public.has_role(auth.uid(),'super_admin'),'needs_activation',false,'reason','account_not_found'); END IF;
  IF p.is_active THEN RETURN jsonb_build_object('allowed',true,'needs_activation',false); END IF;
  SELECT COALESCE(bool_or(ur.force_password_change),false) INTO v_force_password_change
  FROM public.user_roles ur WHERE ur.user_id=auth.uid() AND ur.role::text IN ('bureau','admin');
  IF v_force_password_change AND p.temporary_password_used_at IS NULL THEN
    UPDATE public.user_profiles SET temporary_password_used_at=now(),temporary_password_expires_at=NULL,updated_at=now()
    WHERE user_id=auth.uid() AND temporary_password_used_at IS NULL;
    IF FOUND THEN RETURN jsonb_build_object('allowed',true,'needs_activation',true); END IF;
  END IF;
  RETURN jsonb_build_object('allowed',false,'reason','temporary_password_already_used');
END
$function$;
CREATE OR REPLACE FUNCTION public.enregistrer_compte_bureau(_user_id uuid,_username text,_role_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','auth','pg_temp'
AS $function$
DECLARE v_email text; v_username text := lower(trim(coalesce(_username,'')));
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin'::public.app_role) THEN RAISE EXCEPTION 'Action réservée au super administrateur.'; END IF;
  IF NOT public.verifier_creation_compte_bureau(v_username,_role_id) THEN RAISE EXCEPTION 'Nom d’utilisateur ou rôle non disponible.'; END IF;
  IF _user_id IS NULL OR EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id=_user_id) THEN RAISE EXCEPTION 'Ce compte est déjà rattaché à un profil métier.'; END IF;
  SELECT email INTO v_email FROM auth.users WHERE id=_user_id;
  IF v_email IS NULL THEN RAISE EXCEPTION 'L’identité Supabase Auth est introuvable.'; END IF;
  INSERT INTO public.user_profiles(user_id,username,is_active,temporary_password_expires_at) VALUES(_user_id,v_username,false,NULL);
  INSERT INTO public.user_roles(user_id,role,force_password_change) VALUES(_user_id,'bureau'::public.app_role,true);
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by) VALUES(_user_id,_role_id,auth.uid());
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',_user_id::text,'creation','Création du compte via lien d’invitation Supabase Auth',jsonb_build_object('username',v_username,'email',v_email,'role_id',_role_id));
  RETURN jsonb_build_object('user_id',_user_id,'username',v_username,'email',v_email);
END
$function$;
CREATE OR REPLACE FUNCTION public.obtenir_identifiant_compte_bureau(_user_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public','pg_temp'
AS $function$
DECLARE v_username text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin'::public.app_role) THEN RAISE EXCEPTION 'Action réservée au super administrateur.'; END IF;
  SELECT p.username INTO v_username FROM public.user_profiles p
  WHERE p.user_id=_user_id AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=_user_id AND ur.role::text IN ('bureau','admin'));
  IF v_username IS NULL THEN RAISE EXCEPTION 'Compte du Bureau introuvable.'; END IF;
  RETURN v_username;
END
$function$;
REVOKE ALL ON FUNCTION public.verifier_connexion_bureau() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.verifier_connexion_bureau() TO authenticated;
REVOKE ALL ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.obtenir_identifiant_compte_bureau(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.obtenir_identifiant_compte_bureau(uuid) TO authenticated;
