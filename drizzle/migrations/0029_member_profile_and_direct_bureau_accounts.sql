-- 0029 : signature privée, profil membre et création directe des comptes Bureau Exécutif.

CREATE OR REPLACE FUNCTION public.enregistrer_signature_membre(_adhesion_id uuid, _object_key text, _file_name text, _content_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE v_tuteur_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
  IF _adhesion_id IS NULL
     OR NOT (
       COALESCE(_object_key, '') LIKE _adhesion_id::text || '/%'
       OR COALESCE(_object_key, '') LIKE 'private:https://%.private.blob.vercel-storage.com/le-garrot/adhesions/' || _adhesion_id::text || '/%'
     )
     OR COALESCE(_file_name, '') !~* '^signature-demandeur\.(png|jpe?g|webp)$'
     OR COALESCE(_content_type, '') NOT IN ('image/png', 'image/jpeg', 'image/webp') THEN
    RAISE EXCEPTION 'Fichier de signature invalide.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.adhesions a WHERE a.id=_adhesion_id AND a.user_id=auth.uid() AND a.archive_at IS NULL) THEN
    RAISE EXCEPTION 'Adhésion introuvable ou accès non autorisé.';
  END IF;
  SELECT m.id INTO v_tuteur_id FROM public.membres m WHERE m.adhesion_id=_adhesion_id AND m.lien='Tuteur' ORDER BY m.created_at LIMIT 1;
  IF v_tuteur_id IS NULL THEN RAISE EXCEPTION 'Adhérent principal introuvable.'; END IF;
  IF EXISTS (SELECT 1 FROM public.adhesion_documents d WHERE d.adhesion_id=_adhesion_id AND d.document_type='signature_demandeur') THEN
    RAISE EXCEPTION 'Une signature est déjà enregistrée pour ce dossier.';
  END IF;
  INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type)
  VALUES(_adhesion_id,v_tuteur_id,'signature_demandeur',_object_key,_file_name,_content_type);
END;
$function$;

CREATE OR REPLACE FUNCTION public.modifier_profil_membre(
  _telephone text, _whatsapp text, _telephone_secondaire text, _email text,
  _photo_key text DEFAULT NULL, _photo_file_name text DEFAULT NULL, _photo_content_type text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE v_adhesion public.adhesions%ROWTYPE; v_tuteur_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
  IF length(regexp_replace(coalesce(_telephone,''),'\D','','g'))<8
     OR length(regexp_replace(coalesce(_whatsapp,''),'\D','','g'))<8
     OR (coalesce(trim(_telephone_secondaire),'')<>'' AND length(regexp_replace(_telephone_secondaire,'\D','','g'))<8)
     OR (coalesce(trim(_email),'')<>'' AND _email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') THEN
    RAISE EXCEPTION 'Les coordonnées saisies ne sont pas valides.';
  END IF;
  SELECT * INTO v_adhesion FROM public.adhesions
  WHERE user_id=auth.uid() AND archive_at IS NULL ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Aucun dossier membre associé à cette session.'; END IF;
  UPDATE public.adhesions SET telephone=trim(_telephone),whatsapp=trim(_whatsapp),
    telephone_secondaire=coalesce(trim(_telephone_secondaire),''),email=nullif(trim(_email),'')
  WHERE id=v_adhesion.id;
  UPDATE public.user_profiles SET phone=trim(_telephone),updated_at=now() WHERE user_id=auth.uid();
  IF _photo_key IS NOT NULL THEN
    IF NOT (
      _photo_key LIKE v_adhesion.id::text || '/%'
      OR _photo_key LIKE 'private:https://%.private.blob.vercel-storage.com/le-garrot/adhesions/' || v_adhesion.id::text || '/%'
    ) OR coalesce(_photo_file_name,'')='' OR coalesce(_photo_content_type,'') NOT IN ('image/jpeg','image/png','image/webp') THEN
      RAISE EXCEPTION 'La nouvelle photo est invalide.';
    END IF;
    SELECT id INTO v_tuteur_id FROM public.membres WHERE adhesion_id=v_adhesion.id AND lien='Tuteur' ORDER BY created_at LIMIT 1;
    IF v_tuteur_id IS NULL THEN RAISE EXCEPTION 'Fiche du tuteur introuvable.'; END IF;
    INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type)
    VALUES(v_adhesion.id,v_tuteur_id,'photo_tuteur',_photo_key,_photo_file_name,_photo_content_type);
  END IF;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'profil_membre',v_adhesion.id::text,'modification','Mise à jour par le membre',
    jsonb_build_object('photo_modifiee',_photo_key IS NOT NULL,'telephone_modifie',true));
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.creer_compte_bureau_direct(_username text,_email text,_password_hash text,_role_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','neon_auth','pg_temp'
AS $function$
DECLARE v_user_id uuid:=gen_random_uuid(); v_username text:=lower(trim(_username)); v_email text:=lower(trim(_email)); v_role_key text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Action réservée au Super Admin.'; END IF;
  IF v_username !~ '^[a-z0-9][a-z0-9._-]{2,39}$' THEN RAISE EXCEPTION 'Nom d’utilisateur invalide.'; END IF;
  IF v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Adresse e-mail invalide.'; END IF;
  IF length(coalesce(_password_hash,''))<80 THEN RAISE EXCEPTION 'Mot de passe sécurisé manquant.'; END IF;
  IF EXISTS(SELECT 1 FROM public.user_profiles WHERE lower(username)=v_username) THEN RAISE EXCEPTION 'Ce nom d’utilisateur est déjà utilisé.'; END IF;
  IF EXISTS(SELECT 1 FROM neon_auth."user" WHERE lower(email)=v_email) THEN RAISE EXCEPTION 'Cette adresse e-mail possède déjà un compte.'; END IF;
  SELECT role_key INTO v_role_key FROM public.app_roles WHERE id=_role_id AND active=true AND role_key<>'super_admin';
  IF v_role_key IS NULL THEN RAISE EXCEPTION 'Rôle indisponible ou non autorisé.'; END IF;
  INSERT INTO neon_auth."user"(id,name,email,"emailVerified","createdAt","updatedAt",role,banned)
  VALUES(v_user_id,v_username,v_email,true,now(),now(),'user',false);
  INSERT INTO neon_auth.account(id,"accountId","providerId","userId",password,"createdAt","updatedAt")
  VALUES(gen_random_uuid(),v_user_id::text,'credential',v_user_id,_password_hash,now(),now());
  INSERT INTO public.user_profiles(user_id,username,is_active,activated_at) VALUES(v_user_id,v_username,true,now());
  INSERT INTO public.user_roles(user_id,role,force_password_change) VALUES(v_user_id,'bureau'::public.app_role,true);
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by) VALUES(v_user_id,_role_id,auth.uid());
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',v_user_id::text,'creation','Création directe par le Super Admin',
    jsonb_build_object('username',v_username,'email',v_email,'role',v_role_key,'activation_par_lien',false));
  RETURN jsonb_build_object('user_id',v_user_id,'username',v_username,'email',v_email,'role',v_role_key,'is_active',true);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.enregistrer_signature_membre(uuid,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.modifier_profil_membre(text,text,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.creer_compte_bureau_direct(text,text,text,uuid) TO authenticated;
