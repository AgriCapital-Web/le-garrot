-- LE GARROT: création des comptes du Bureau avec identifiants initiaux et identité complète.
CREATE OR REPLACE FUNCTION public.enregistrer_compte_bureau(
  _user_id uuid,_username text,_role_id uuid,_first_name text,_last_name text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public','auth','pg_temp'
AS $function$
DECLARE
  v_email text;
  v_username text := lower(trim(coalesce(_username,'')));
  v_first_name text := nullif(trim(coalesce(_first_name,'')),'');
  v_last_name text := nullif(trim(coalesce(_last_name,'')),'');
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin'::public.app_role) THEN RAISE EXCEPTION 'Action réservée au super administrateur.'; END IF;
  IF NOT public.verifier_creation_compte_bureau(v_username,_role_id) THEN RAISE EXCEPTION 'Nom d’utilisateur ou rôle non disponible.'; END IF;
  IF _user_id IS NULL OR EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id=_user_id) THEN RAISE EXCEPTION 'Ce compte est déjà rattaché à un profil métier.'; END IF;
  IF v_first_name IS NULL OR v_last_name IS NULL THEN RAISE EXCEPTION 'Le nom et le prénom sont obligatoires.'; END IF;
  SELECT email INTO v_email FROM auth.users WHERE id=_user_id;
  IF v_email IS NULL THEN RAISE EXCEPTION 'L’identité Supabase Auth est introuvable.'; END IF;
  INSERT INTO public.user_profiles(user_id,username,first_name,last_name,is_active,temporary_password_expires_at)
  VALUES(_user_id,v_username,v_first_name,v_last_name,false,NULL);
  INSERT INTO public.user_roles(user_id,role,force_password_change) VALUES(_user_id,'bureau'::public.app_role,true);
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by) VALUES(_user_id,_role_id,auth.uid());
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',_user_id::text,'creation','Création du compte avec mot de passe provisoire et activation au premier accès',
    jsonb_build_object('username',v_username,'email',v_email,'first_name',v_first_name,'last_name',v_last_name,'role_id',_role_id));
  RETURN jsonb_build_object('user_id',_user_id,'username',v_username,'email',v_email,'first_name',v_first_name,'last_name',v_last_name);
END
$function$;
CREATE OR REPLACE FUNCTION public.enregistrer_compte_bureau(_user_id uuid,_username text,_role_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO 'public','pg_temp'
AS $function$ SELECT public.enregistrer_compte_bureau(_user_id,_username,_role_id,NULL,NULL); $function$;
REVOKE ALL ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid) TO authenticated;
