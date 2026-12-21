-- Activation des comptes Bureau après le seul changement du mot de passe temporaire.
CREATE OR REPLACE FUNCTION public.activer_compte_bureau_profil(
  _first_name text DEFAULT NULL,
  _last_name text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _avatar_url text DEFAULT NULL,
  _residence_address text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE p public.user_profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Session requise.'; END IF;
  SELECT * INTO p FROM public.user_profiles WHERE user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil du compte Bureau introuvable.'; END IF;
  UPDATE public.user_profiles SET
    first_name=COALESCE(NULLIF(trim(COALESCE(_first_name,'')),''),first_name),
    last_name=COALESCE(NULLIF(trim(COALESCE(_last_name,'')),''),last_name),
    phone=COALESCE(NULLIF(trim(COALESCE(_phone,'')),''),phone),
    avatar_url=COALESCE(NULLIF(trim(COALESCE(_avatar_url,'')),''),avatar_url),
    residence_address=COALESCE(NULLIF(trim(COALESCE(_residence_address,'')),''),residence_address),
    is_active=true, activated_at=COALESCE(activated_at,now()),
    activation_token_hash=NULL, activation_expires_at=NULL,
    temporary_password_expires_at=NULL, temporary_password_used_at=COALESCE(temporary_password_used_at,now()),
    updated_at=now()
  WHERE user_id=auth.uid();
  UPDATE public.user_roles SET force_password_change=false WHERE user_id=auth.uid();
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',auth.uid()::text,'activation','Activation après changement du mot de passe temporaire',
    jsonb_build_object('username',p.username));
  RETURN true;
END
$function$;
REVOKE ALL ON FUNCTION public.activer_compte_bureau_profil(text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activer_compte_bureau_profil(text,text,text,text,text) TO authenticated;
