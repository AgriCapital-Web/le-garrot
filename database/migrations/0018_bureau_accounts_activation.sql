-- Appliquée sur Neon production le 17 décembre 2026.
-- Comptes du Bureau Exécutif : création par le Super Admin, activation contrôlée et réactivation.
-- Comptes du Bureau Exécutif : création par le Super Admin, activation contrôlée et réactivation.
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS residence_address text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS activation_token_hash text,
  ADD COLUMN IF NOT EXISTS activation_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS temporary_password_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS temporary_password_used_at timestamptz,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS user_profiles_username_lower_uidx
  ON public.user_profiles (lower(username));

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT CASE
    WHEN _user_id IS NULL OR _permission_key IS NULL THEN false
    WHEN EXISTS (SELECT 1 FROM public.user_profiles p WHERE p.user_id=_user_id AND p.is_active=false) THEN false
    WHEN EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=_user_id AND ur.role::text='super_admin') THEN true
    ELSE EXISTS (
      SELECT 1 FROM public.user_role_assignments ura
      JOIN public.app_roles r ON r.id=ura.role_id AND r.active=true
      JOIN public.app_role_permissions rp ON rp.role_id=r.id
      WHERE ura.user_id=_user_id AND rp.permission_key=_permission_key
    )
  END
$function$;

CREATE OR REPLACE FUNCTION public.mes_permissions()
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN ARRAY[]::text[]
    WHEN EXISTS (SELECT 1 FROM public.user_profiles p WHERE p.user_id=auth.uid() AND p.is_active=false) THEN ARRAY[]::text[]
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

CREATE OR REPLACE FUNCTION public.creer_compte_bureau(
  _username text, _email text, _password_hash text, _role_id uuid, _activation_token_hash text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
DECLARE
  v_user_id uuid := gen_random_uuid();
  v_username text := lower(trim(_username));
  v_email text := lower(trim(_email));
  v_role_key text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin') THEN
    RAISE EXCEPTION 'Action réservée au Super Admin.';
  END IF;
  IF v_username !~ '^[a-z0-9][a-z0-9._-]{2,39}$' THEN
    RAISE EXCEPTION 'Nom d’utilisateur invalide.';
  END IF;
  IF v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'Adresse e-mail invalide.';
  END IF;
  IF length(coalesce(_password_hash,'')) < 80 OR length(coalesce(_activation_token_hash,'')) <> 64 THEN
    RAISE EXCEPTION 'Données de sécurité incomplètes.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE lower(username)=v_username) THEN
    RAISE EXCEPTION 'Ce nom d’utilisateur est déjà utilisé.';
  END IF;
  IF EXISTS (SELECT 1 FROM neon_auth."user" WHERE lower(email)=v_email) THEN
    RAISE EXCEPTION 'Cette adresse e-mail possède déjà un compte.';
  END IF;
  SELECT role_key INTO v_role_key FROM public.app_roles
    WHERE id=_role_id AND active=true AND role_key<>'super_admin';
  IF v_role_key IS NULL THEN RAISE EXCEPTION 'Rôle indisponible ou non autorisé.'; END IF;

  INSERT INTO neon_auth."user"(id,name,email,"emailVerified","createdAt","updatedAt",role,banned)
  VALUES(v_user_id,v_username,v_email,true,now(),now(),'user',false);
  INSERT INTO neon_auth.account(id,"accountId","providerId","userId",password,"createdAt","updatedAt")
  VALUES(gen_random_uuid(),v_user_id::text,'credential',v_user_id,_password_hash,now(),now());
  INSERT INTO public.user_profiles(user_id,username,is_active,activation_token_hash,activation_expires_at,temporary_password_expires_at)
  VALUES(v_user_id,v_username,false,_activation_token_hash,now()+interval '10 minutes',now()+interval '10 minutes');
  INSERT INTO public.user_roles(user_id,role,force_password_change)
  VALUES(v_user_id,'bureau'::public.app_role,true);
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by)
  VALUES(v_user_id,_role_id,auth.uid());
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',v_user_id::text,'creation','Création par le Super Admin',
    jsonb_build_object('username',v_username,'email',v_email,'role',v_role_key,'activation_expires_at',now()+interval '10 minutes'));
  RETURN jsonb_build_object('user_id',v_user_id,'username',v_username,'email',v_email,'role',v_role_key);
END
$function$;

CREATE OR REPLACE FUNCTION public.verifier_connexion_bureau()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
DECLARE
  p public.user_profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('allowed',false,'reason','session_missing'); END IF;
  SELECT * INTO p FROM public.user_profiles WHERE user_id=auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('allowed',public.has_role(auth.uid(),'super_admin'),'needs_activation',false,'reason','account_not_found'); END IF;
  IF p.is_active THEN RETURN jsonb_build_object('allowed',true,'needs_activation',false); END IF;
  IF p.temporary_password_used_at IS NULL
     AND p.temporary_password_expires_at IS NOT NULL
     AND p.temporary_password_expires_at > now() THEN
    UPDATE public.user_profiles SET temporary_password_used_at=now(),updated_at=now()
    WHERE user_id=auth.uid() AND temporary_password_used_at IS NULL;
    IF FOUND THEN RETURN jsonb_build_object('allowed',true,'needs_activation',true); END IF;
  END IF;
  RETURN jsonb_build_object('allowed',false,'reason',
    CASE WHEN p.temporary_password_expires_at IS NULL OR p.temporary_password_expires_at <= now()
      THEN 'temporary_password_expired' ELSE 'temporary_password_already_used' END);
END
$function$;

CREATE OR REPLACE FUNCTION public.activer_compte_bureau_profil(
  _first_name text, _last_name text, _phone text, _avatar_url text, _residence_address text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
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
  UPDATE neon_auth."user" SET name=trim(_first_name)||' '||trim(_last_name),
    image=nullif(trim(coalesce(_avatar_url,'')),''),"updatedAt"=now() WHERE id=auth.uid();
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',auth.uid()::text,'activation','Activation du profil et remplacement du mot de passe temporaire',
    jsonb_build_object('username',p.username));
  RETURN true;
END
$function$;

CREATE OR REPLACE FUNCTION public.valider_activation_bureau_lien(
  _username text, _token text, _password_hash text,
  _first_name text, _last_name text, _phone text, _avatar_url text, _residence_address text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
DECLARE p public.user_profiles%ROWTYPE; v_email text;
BEGIN
  IF length(coalesce(_token,''))<32 OR length(coalesce(_password_hash,''))<80 THEN
    RAISE EXCEPTION 'Lien d’activation invalide.';
  END IF;
  SELECT * INTO p FROM public.user_profiles
  WHERE lower(username)=lower(trim(_username)) FOR UPDATE;
  IF NOT FOUND OR p.is_active OR p.activation_expires_at IS NULL
     OR p.activation_expires_at<=now()
     OR p.activation_token_hash IS DISTINCT FROM encode(sha256(convert_to(_token,'UTF8')),'hex') THEN
    RAISE EXCEPTION 'Lien d’activation invalide ou expiré. Demandez une réactivation au Super Admin.';
  END IF;
  IF length(trim(coalesce(_first_name,'')))<2 OR length(trim(coalesce(_last_name,'')))<2
     OR length(regexp_replace(coalesce(_phone,''),'[^0-9]','','g'))<8
     OR length(trim(coalesce(_residence_address,'')))<5 THEN
    RAISE EXCEPTION 'Complétez correctement tous les champs obligatoires du profil.';
  END IF;
  SELECT email INTO v_email FROM neon_auth."user" WHERE id=p.user_id;
  UPDATE neon_auth.account SET password=_password_hash,"updatedAt"=now()
    WHERE "userId"=p.user_id AND "providerId"='credential';
  IF NOT FOUND THEN RAISE EXCEPTION 'Identifiant de connexion introuvable.'; END IF;
  UPDATE public.user_profiles SET
    first_name=trim(_first_name),last_name=trim(_last_name),phone=trim(_phone),
    avatar_url=nullif(trim(coalesce(_avatar_url,'')),''),residence_address=trim(_residence_address),
    is_active=true,activated_at=now(),activation_token_hash=NULL,activation_expires_at=NULL,
    temporary_password_expires_at=NULL,temporary_password_used_at=now(),updated_at=now()
  WHERE user_id=p.user_id;
  UPDATE public.user_roles SET force_password_change=false WHERE user_id=p.user_id;
  UPDATE neon_auth."user" SET name=trim(_first_name)||' '||trim(_last_name),
    image=nullif(trim(coalesce(_avatar_url,'')),''),"updatedAt"=now() WHERE id=p.user_id;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(p.user_id,'compte_bureau',p.user_id::text,'activation_lien','Activation par lien individuel',
    jsonb_build_object('username',p.username));
  RETURN jsonb_build_object('email',v_email,'user_id',p.user_id);
END
$function$;

CREATE OR REPLACE FUNCTION public.reactiver_mot_de_passe_bureau(
  _user_id uuid, _password_hash text, _activation_token_hash text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
DECLARE p public.user_profiles%ROWTYPE; v_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin') THEN
    RAISE EXCEPTION 'Action réservée au Super Admin.';
  END IF;
  SELECT * INTO p FROM public.user_profiles WHERE user_id=_user_id FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Compte du Bureau introuvable ou non réactivable.';
  END IF;
  IF length(coalesce(_password_hash,''))<80 OR length(coalesce(_activation_token_hash,''))<>64 THEN
    RAISE EXCEPTION 'Données de sécurité incomplètes.';
  END IF;
  SELECT email INTO v_email FROM neon_auth."user" WHERE id=_user_id;
  UPDATE neon_auth.account SET password=_password_hash,"updatedAt"=now()
    WHERE "userId"=_user_id AND "providerId"='credential';
  IF NOT FOUND THEN RAISE EXCEPTION 'Identifiant de connexion introuvable.'; END IF;
  UPDATE public.user_profiles SET is_active=false,activation_token_hash=_activation_token_hash,
    activation_expires_at=now()+interval '10 minutes',temporary_password_expires_at=now()+interval '10 minutes',
    temporary_password_used_at=NULL,updated_at=now()
  WHERE user_id=_user_id;
  UPDATE public.user_roles SET force_password_change=true WHERE user_id=_user_id;
  DELETE FROM neon_auth.session WHERE "userId"=_user_id;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',_user_id::text,'reactivation','Réactivation du mot de passe temporaire',
    jsonb_build_object('email',v_email,'temporary_password_expires_at',now()+interval '10 minutes'));
  RETURN jsonb_build_object('user_id',_user_id,'email',v_email,'username',p.username);
END
$function$;

DROP FUNCTION IF EXISTS public.lister_comptes_bureau();
CREATE FUNCTION public.lister_comptes_bureau()
RETURNS TABLE(
  user_id uuid,email text,username text,roles text[],force_password_change boolean,
  is_active boolean,temporary_password_expires_at timestamptz,activated_at timestamptz,
  first_name text,last_name text,phone text,avatar_url text,residence_address text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
  SELECT u.id,u.email,COALESCE(p.username,''),
    COALESCE(array_agg(DISTINCT role_values.role_key) FILTER (WHERE role_values.role_key IS NOT NULL),ARRAY[]::text[]),
    COALESCE(bool_or(ur.force_password_change),false),COALESCE(p.is_active,true),
    p.temporary_password_expires_at,p.activated_at,p.first_name,p.last_name,p.phone,p.avatar_url,p.residence_address
  FROM neon_auth."user" u
  LEFT JOIN public.user_profiles p ON p.user_id=u.id
  LEFT JOIN public.user_roles ur ON ur.user_id=u.id
  LEFT JOIN LATERAL (
    SELECT r.role_key FROM public.user_role_assignments ura
    JOIN public.app_roles r ON r.id=ura.role_id AND r.active=true WHERE ura.user_id=u.id
    UNION SELECT 'super_admin'::text FROM public.user_roles ur2 WHERE ur2.user_id=u.id AND ur2.role::text='super_admin'
    UNION SELECT ur3.role::text FROM public.user_roles ur3 WHERE ur3.user_id=u.id AND ur3.role::text IN ('admin','bureau')
  ) role_values ON true
  WHERE auth.uid() IS NOT NULL AND public.has_permission(auth.uid(),'users.view')
    AND (EXISTS(SELECT 1 FROM public.user_role_assignments ura WHERE ura.user_id=u.id)
      OR EXISTS(SELECT 1 FROM public.user_roles urx WHERE urx.user_id=u.id AND urx.role::text IN ('admin','bureau','super_admin')))
  GROUP BY u.id,u.email,p.username,p.is_active,p.temporary_password_expires_at,p.activated_at,
    p.first_name,p.last_name,p.phone,p.avatar_url,p.residence_address
  ORDER BY lower(COALESCE(p.username,u.email))
$function$;

REVOKE ALL ON FUNCTION public.creer_compte_bureau(text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verifier_connexion_bureau() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.activer_compte_bureau_profil(text,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.valider_activation_bureau_lien(text,text,text,text,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reactiver_mot_de_passe_bureau(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creer_compte_bureau(text,text,text,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verifier_connexion_bureau() TO authenticated;
GRANT EXECUTE ON FUNCTION public.activer_compte_bureau_profil(text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.valider_activation_bureau_lien(text,text,text,text,text,text,text,text) TO anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.reactiver_mot_de_passe_bureau(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lister_comptes_bureau() TO authenticated;

COMMENT ON COLUMN public.user_profiles.is_active IS 'Compte du Bureau activé uniquement après changement du mot de passe et complétion du profil.';
COMMENT ON COLUMN public.user_profiles.temporary_password_expires_at IS 'Échéance du mot de passe temporaire : 10 minutes après création ou réactivation.';
COMMENT ON COLUMN public.user_profiles.activation_token_hash IS 'Empreinte SHA-256 du lien individuel d’activation, jamais stocké en clair.';
