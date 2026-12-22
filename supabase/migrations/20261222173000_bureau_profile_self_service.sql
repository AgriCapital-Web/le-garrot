-- Bureau profile self-service: expose only the current authenticated account and allow it to update its own avatar key.
CREATE OR REPLACE FUNCTION public.mon_profil_bureau()
RETURNS TABLE(first_name text, last_name text, phone text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p.first_name, p.last_name, p.phone, p.avatar_url
  FROM public.user_profiles p
  WHERE p.user_id = auth.uid()
    AND public.est_bureau()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.modifier_photo_profil_bureau(_avatar_url text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.est_bureau() THEN
    RAISE EXCEPTION 'Action réservée à un compte du Bureau Exécutif.';
  END IF;
  IF coalesce(_avatar_url, '') !~ ('^profils-bureau/' || auth.uid()::text || '/[A-Za-z0-9._-]{1,100}\.(jpg|png|webp)$') THEN
    RAISE EXCEPTION 'Référence de photo invalide.';
  END IF;
  UPDATE public.user_profiles
  SET avatar_url = _avatar_url, updated_at = now()
  WHERE user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil du Bureau introuvable.';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.mon_profil_bureau() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.modifier_photo_profil_bureau(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mon_profil_bureau() TO authenticated;
GRANT EXECUTE ON FUNCTION public.modifier_photo_profil_bureau(text) TO authenticated;
