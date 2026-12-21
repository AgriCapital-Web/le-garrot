-- 0042: align public adhesion references and keep member profiles in sync.
-- The human-facing adhesion number is allocated by prochain_numero_adhesion().
-- Do not allocate a second independent sequence for the same public reference.
ALTER TABLE public.adhesions ALTER COLUMN reference DROP DEFAULT;

CREATE OR REPLACE FUNCTION public.synchroniser_reference_adhesion()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.numero IS NOT NULL AND NEW.numero <> '' THEN
    NEW.reference := NEW.numero;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS adhesions_reference_sync ON public.adhesions;
CREATE TRIGGER adhesions_reference_sync
BEFORE INSERT OR UPDATE OF numero ON public.adhesions
FOR EACH ROW EXECUTE FUNCTION public.synchroniser_reference_adhesion();

CREATE OR REPLACE FUNCTION public.synchroniser_profil_depuis_adhesion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_photo text;
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  SELECT object_key INTO v_photo
  FROM public.adhesion_documents
  WHERE adhesion_id = NEW.id AND document_type = 'photo_tuteur'
  ORDER BY created_at DESC LIMIT 1;

  INSERT INTO public.user_profiles(user_id, username, first_name, last_name, phone, avatar_url, is_active)
  VALUES (
    NEW.user_id,
    'membre-' || replace(left(NEW.user_id::text, 8), '-', ''),
    NEW.prenoms, NEW.nom, NEW.telephone, v_photo, true
  )
  ON CONFLICT (user_id) DO UPDATE SET
    first_name = coalesce(nullif(EXCLUDED.first_name, ''), public.user_profiles.first_name),
    last_name = coalesce(nullif(EXCLUDED.last_name, ''), public.user_profiles.last_name),
    phone = coalesce(nullif(EXCLUDED.phone, ''), public.user_profiles.phone),
    avatar_url = coalesce(v_photo, public.user_profiles.avatar_url),
    updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS adhesion_profile_sync ON public.adhesions;
CREATE TRIGGER adhesion_profile_sync
AFTER INSERT OR UPDATE OF user_id, nom, prenoms, telephone ON public.adhesions
FOR EACH ROW EXECUTE FUNCTION public.synchroniser_profil_depuis_adhesion();

CREATE OR REPLACE FUNCTION public.synchroniser_photo_tuteur_profil()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_adhesion public.adhesions%ROWTYPE;
BEGIN
  IF NEW.document_type <> 'photo_tuteur' THEN RETURN NEW; END IF;
  SELECT * INTO v_adhesion FROM public.adhesions WHERE id = NEW.adhesion_id;
  IF NOT FOUND OR v_adhesion.user_id IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.user_profiles(user_id, username, first_name, last_name, phone, avatar_url, is_active)
  VALUES (
    v_adhesion.user_id,
    'membre-' || replace(left(v_adhesion.user_id::text, 8), '-', ''),
    v_adhesion.prenoms, v_adhesion.nom, v_adhesion.telephone, NEW.object_key, true
  )
  ON CONFLICT (user_id) DO UPDATE SET
    avatar_url = EXCLUDED.avatar_url,
    updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS adhesion_photo_profile_sync ON public.adhesion_documents;
CREATE TRIGGER adhesion_photo_profile_sync
AFTER INSERT OR UPDATE OF object_key, document_type ON public.adhesion_documents
FOR EACH ROW EXECUTE FUNCTION public.synchroniser_photo_tuteur_profil();

-- Backfill profile rows for existing linked member accounts.
INSERT INTO public.user_profiles(user_id, username, first_name, last_name, phone, avatar_url, is_active)
SELECT a.user_id,
       'membre-' || replace(left(a.user_id::text, 8), '-', ''),
       a.prenoms, a.nom, a.telephone,
       (SELECT d.object_key FROM public.adhesion_documents d
        WHERE d.adhesion_id = a.id AND d.document_type = 'photo_tuteur'
        ORDER BY d.created_at DESC LIMIT 1),
       true
FROM public.adhesions a
WHERE a.user_id IS NOT NULL
ON CONFLICT (user_id) DO UPDATE SET
  first_name = EXCLUDED.first_name,
  last_name = EXCLUDED.last_name,
  phone = EXCLUDED.phone,
  avatar_url = coalesce(EXCLUDED.avatar_url, public.user_profiles.avatar_url),
  updated_at = now();

-- Existing reference corrected from GAR-00003 to its canonical number GAR-00001.
UPDATE public.adhesions SET reference = numero
WHERE numero IS NOT NULL AND numero <> '' AND reference IS DISTINCT FROM numero;
ALTER TABLE public.adhesions ALTER COLUMN reference DROP DEFAULT;
