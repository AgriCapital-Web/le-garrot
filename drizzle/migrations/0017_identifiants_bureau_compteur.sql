-- Synchronisation stricte de l'identifiant public et technique.
-- Le compteur transactionnel ne consomme un numéro que si la transaction aboutit.
CREATE TABLE IF NOT EXISTS public.adhesion_numero_counter (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  last_number bigint NOT NULL CHECK (last_number >= 0)
);
INSERT INTO public.adhesion_numero_counter(singleton,last_number)
SELECT true, COALESCE(MAX(NULLIF(regexp_replace(numero,'[^0-9]','','g'),'')::bigint),0)
FROM public.adhesions
ON CONFLICT (singleton) DO UPDATE
SET last_number = GREATEST(public.adhesion_numero_counter.last_number, EXCLUDED.last_number);

CREATE OR REPLACE FUNCTION public.prochain_numero_adhesion()
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE n bigint;
BEGIN
  INSERT INTO public.adhesion_numero_counter(singleton,last_number)
  VALUES(true,0) ON CONFLICT(singleton) DO NOTHING;
  UPDATE public.adhesion_numero_counter
  SET last_number=last_number+1
  WHERE singleton=true
  RETURNING last_number INTO n;
  RETURN 'GAR-' || lpad(n::text,5,'0');
END;
$$;
REVOKE ALL ON FUNCTION public.prochain_numero_adhesion() FROM PUBLIC;
ALTER TABLE public.adhesions ALTER COLUMN numero SET DEFAULT public.prochain_numero_adhesion();

-- La référence technique est exactement le numéro public.
UPDATE public.adhesions SET auth_reference=numero
WHERE auth_reference IS DISTINCT FROM numero;

-- Conserver le même utilisateur Neon Auth et son UUID ; son adresse technique
-- est recalculée par l'API au prochain accès avec le nouveau numéro.
UPDATE neon_auth."user"
SET email='m-9962e03242cd1e530f43404ab14a@members.legarrot.ci',
    "emailVerified"=true, "updatedAt"=now()
WHERE id=(SELECT user_id FROM public.adhesions
          WHERE numero='GAR-00001' AND archive_at IS NULL LIMIT 1);

-- Les comptes membres ne doivent pas apparaître dans le registre des comptes du Bureau.
CREATE OR REPLACE FUNCTION public.lister_comptes_bureau()
RETURNS TABLE(user_id uuid,email text,username text,roles text[],force_password_change boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, neon_auth, pg_temp
AS $$
  SELECT u.id,u.email,COALESCE(p.username,''),
    COALESCE(array_agg(DISTINCT role_values.role_key) FILTER (WHERE role_values.role_key IS NOT NULL),ARRAY[]::text[]),
    COALESCE(bool_or(ur.force_password_change),false)
  FROM neon_auth."user" u
  LEFT JOIN public.user_profiles p ON p.user_id=u.id
  LEFT JOIN public.user_roles ur ON ur.user_id=u.id
  LEFT JOIN LATERAL (
    SELECT r.role_key FROM public.user_role_assignments ura
    JOIN public.app_roles r ON r.id=ura.role_id AND r.active=true
    WHERE ura.user_id=u.id
    UNION
    SELECT 'super_admin'::text FROM public.user_roles ur2
    WHERE ur2.user_id=u.id AND ur2.role::text='super_admin'
    UNION
    SELECT ur3.role::text FROM public.user_roles ur3
    WHERE ur3.user_id=u.id AND ur3.role::text IN ('admin','bureau')
  ) role_values ON true
  WHERE auth.uid() IS NOT NULL
    AND public.has_permission(auth.uid(),'users.view')
    AND (
      EXISTS (SELECT 1 FROM public.user_role_assignments ura WHERE ura.user_id=u.id)
      OR EXISTS (SELECT 1 FROM public.user_roles urx WHERE urx.user_id=u.id AND urx.role::text IN ('admin','bureau','super_admin'))
    )
  GROUP BY u.id,u.email,p.username
  ORDER BY lower(COALESCE(p.username,u.email))
$$;

CREATE OR REPLACE FUNCTION public.supprimer_compte_bureau(_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, neon_auth, pg_temp
AS $$
DECLARE cible_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'super_admin') THEN
    RAISE EXCEPTION 'Action réservée au super administrateur.';
  END IF;
  IF _user_id IS NULL OR _user_id=auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas supprimer votre propre compte.';
  END IF;
  SELECT email INTO cible_email FROM neon_auth."user" WHERE id=_user_id;
  IF cible_email IS NULL THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Un compte super administrateur ne peut pas être supprimé depuis cet écran.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_role_assignments WHERE user_id=_user_id
    UNION ALL
    SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text IN ('admin','bureau')
  ) THEN
    RAISE EXCEPTION 'Ce compte n’est pas un compte du Bureau.';
  END IF;
  INSERT INTO public.journal_operations(acteur_id,entite,entite_id,action,motif,details)
  VALUES(auth.uid(),'compte_bureau',_user_id::text,'suppression','Suppression demandée par le super administrateur',
    jsonb_build_object('email',cible_email,'user_id',_user_id));
  UPDATE public.adhesions SET user_id=NULL WHERE user_id=_user_id;
  DELETE FROM public.user_role_assignments WHERE user_id=_user_id;
  DELETE FROM neon_auth."user" WHERE id=_user_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.supprimer_compte_bureau(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.supprimer_compte_bureau(uuid) TO authenticated;
