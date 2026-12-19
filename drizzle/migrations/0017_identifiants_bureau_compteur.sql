ALTER TABLE public.adhesions ADD COLUMN IF NOT EXISTS auth_reference text;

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
