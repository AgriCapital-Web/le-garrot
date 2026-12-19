-- 0040: utiliser les opérations officielles Neon Auth ; conserver les données métier séparées.
DROP FUNCTION IF EXISTS public.creer_compte_bureau_direct(text,text,text,uuid);
DROP FUNCTION IF EXISTS public.creer_compte_bureau(text,text,text,uuid,text);
DROP FUNCTION IF EXISTS public.reactiver_mot_de_passe_bureau(uuid,text,text);
DROP FUNCTION IF EXISTS public.valider_activation_bureau_lien(text,text,text,text,text,text,text,text);

CREATE OR REPLACE FUNCTION public.verifier_creation_compte_bureau(_username text, _role_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RETURN false;
  END IF;
  IF _username IS NULL OR lower(trim(_username)) !~ '^[a-z0-9][a-z0-9._-]{2,39}$' THEN
    RETURN false;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE lower(username)=lower(trim(_username))) THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.app_roles
    WHERE id=_role_id AND active=true AND role_key <> 'super_admin'
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.enregistrer_compte_bureau(_user_id uuid, _username text, _role_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'neon_auth', 'pg_temp'
AS $function$
DECLARE v_email text; v_username text := lower(trim(coalesce(_username,'')));
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'Action réservée au super administrateur.';
  END IF;
  IF NOT public.verifier_creation_compte_bureau(v_username,_role_id) THEN
    RAISE EXCEPTION 'Nom d’utilisateur ou rôle non disponible.';
  END IF;
  IF _user_id IS NULL OR EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id=_user_id) THEN
    RAISE EXCEPTION 'Ce compte est déjà rattaché à un profil métier.';
  END IF;
  SELECT email INTO v_email FROM neon_auth."user" WHERE id=_user_id;
  IF v_email IS NULL THEN RAISE EXCEPTION 'Le compte Neon Auth n’existe pas.'; END IF;

  INSERT INTO public.user_profiles(user_id,username,is_active,temporary_password_expires_at)
  VALUES(_user_id,v_username,false,now()+interval '10 minutes');
  INSERT INTO public.user_roles(user_id,role,force_password_change)
  VALUES(_user_id,'bureau'::public.app_role,true);
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by)
  VALUES(_user_id,_role_id,auth.uid());
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',_user_id::text,'creation','Création du compte via Neon Auth officiel',
    jsonb_build_object('username',v_username,'email',v_email,'role_id',_role_id));
  RETURN jsonb_build_object('user_id',_user_id,'username',v_username,'email',v_email);
END
$function$;

CREATE OR REPLACE FUNCTION public.obtenir_email_compte_bureau(_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'neon_auth', 'pg_temp'
AS $function$
DECLARE v_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'Action réservée au super administrateur.';
  END IF;
  SELECT u.email INTO v_email
  FROM neon_auth."user" u
  WHERE u.id=_user_id
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=_user_id AND ur.role::text IN ('bureau','admin'));
  IF v_email IS NULL THEN RAISE EXCEPTION 'Compte du Bureau introuvable.'; END IF;
  RETURN v_email;
END
$function$;

CREATE OR REPLACE FUNCTION public.activer_compte_bureau_profil(_first_name text, _last_name text, _phone text, _avatar_url text, _residence_address text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE p public.user_profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Session requise.'; END IF;
  SELECT * INTO p FROM public.user_profiles WHERE user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND OR p.is_active OR p.temporary_password_used_at IS NULL THEN
    RAISE EXCEPTION 'Cette activation n’est pas autorisée ou a déjà été effectuée.';
  END IF;
  IF length(trim(coalesce(_first_name,'')))<2 OR length(trim(coalesce(_last_name,'')))<2
     OR length(regexp_replace(coalesce(_phone,''),'[^0-9]','','g'))<8
     OR length(trim(coalesce(_residence_address,'')))<5 THEN
    RAISE EXCEPTION 'Complétez correctement tous les champs obligatoires du profil.';
  END IF;
  UPDATE public.user_profiles SET
    first_name=trim(_first_name),last_name=trim(_last_name),phone=trim(_phone),
    avatar_url=nullif(trim(coalesce(_avatar_url,'')),''),residence_address=trim(_residence_address),
    is_active=true,activated_at=now(),activation_token_hash=NULL,activation_expires_at=NULL,
    temporary_password_expires_at=NULL,updated_at=now()
  WHERE user_id=auth.uid();
  UPDATE public.user_roles SET force_password_change=false WHERE user_id=auth.uid();
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',auth.uid()::text,'activation','Activation du profil et remplacement du mot de passe temporaire',
    jsonb_build_object('username',p.username));
  RETURN true;
END
$function$
;

CREATE OR REPLACE FUNCTION public.supprimer_compte_bureau(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE cible_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'Action réservée au super administrateur.';
  END IF;
  IF _user_id IS NULL OR _user_id=auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas révoquer votre propre compte.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Un compte super administrateur ne peut pas être révoqué depuis cet écran.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_role_assignments WHERE user_id=_user_id
    UNION ALL
    SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text IN ('admin','bureau')
  ) THEN
    RAISE EXCEPTION 'Ce compte ne possède aucun accès Bureau à révoquer.';
  END IF;
  SELECT email INTO cible_email FROM neon_auth."user" WHERE id=_user_id;
  UPDATE public.user_profiles SET is_active=false,activation_token_hash=NULL,activation_expires_at=NULL,
    temporary_password_expires_at=NULL,temporary_password_used_at=NULL,updated_at=now()
  WHERE user_id=_user_id;
  DELETE FROM public.user_role_assignments WHERE user_id=_user_id;
  DELETE FROM public.user_roles WHERE user_id=_user_id;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',_user_id::text,'retrait_acces','Révocation des rôles applicatifs ; identité Neon Auth conservée',
    jsonb_build_object('email',cible_email,'user_id',_user_id));
  RETURN true;
END
$function$;

REVOKE ALL ON FUNCTION public.verifier_creation_compte_bureau(text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.obtenir_email_compte_bureau(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.activer_compte_bureau_profil(text,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.supprimer_compte_bureau(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verifier_creation_compte_bureau(text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enregistrer_compte_bureau(uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.obtenir_email_compte_bureau(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activer_compte_bureau_profil(text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.supprimer_compte_bureau(uuid) TO authenticated;
