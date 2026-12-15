-- 0016 — Invitations administrateurs par e-mail et activation sécurisée.
-- Les rôles applicatifs ne sont attribués qu'après vérification de l'e-mail
-- et acceptation de l'invitation Neon Auth correspondante.

CREATE TABLE IF NOT EXISTS public.app_invitation_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  organization_id text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_admin_invitations (
  invitation_id text PRIMARY KEY,
  email text NOT NULL,
  role_id uuid NOT NULL REFERENCES public.app_roles(id) ON DELETE RESTRICT,
  invited_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','cancelled','expired')),
  accepted_at timestamptz,
  accepted_by uuid,
  cancelled_at timestamptz,
  CONSTRAINT app_admin_invitations_email_nonempty CHECK (length(trim(email)) > 3)
);

CREATE INDEX IF NOT EXISTS app_admin_invitations_email_idx
  ON public.app_admin_invitations (lower(email), created_at DESC);
CREATE INDEX IF NOT EXISTS app_admin_invitations_pending_idx
  ON public.app_admin_invitations (expires_at)
  WHERE status='pending';

ALTER TABLE public.app_invitation_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_admin_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_invitation_config, public.app_admin_invitations FROM PUBLIC, anonymous, authenticated;

CREATE OR REPLACE FUNCTION public.lire_organisation_invitation()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
  SELECT c.organization_id
  FROM public.app_invitation_config c
  WHERE auth.uid() IS NOT NULL AND public.has_permission(auth.uid(),'roles.manage')
  LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.enregistrer_organisation_invitation(_organization_id text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
DECLARE saved_id text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'roles.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante';
  END IF;
  IF length(trim(COALESCE(_organization_id,''))) < 8 THEN
    RAISE EXCEPTION 'Identifiant d’organisation invalide';
  END IF;
  INSERT INTO public.app_invitation_config(singleton,organization_id,created_by)
  VALUES(true,trim(_organization_id),auth.uid())
  ON CONFLICT(singleton) DO UPDATE
    SET organization_id=public.app_invitation_config.organization_id
  RETURNING organization_id INTO saved_id;
  RETURN saved_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.enregistrer_invitation_admin(
  _invitation_id text,_email text,_role_id uuid
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
DECLARE normalized_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'roles.manage') THEN
    RAISE EXCEPTION 'Seul le super administrateur peut inviter un administrateur';
  END IF;
  normalized_email := lower(trim(COALESCE(_email,'')));
  IF length(trim(COALESCE(_invitation_id,''))) < 8
     OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'Invitation ou adresse e-mail invalide';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.app_roles
    WHERE id=_role_id AND active=true AND role_key <> 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Rôle introuvable, inactif ou réservé';
  END IF;
  IF EXISTS (
    SELECT 1 FROM neon_auth."user" u
    JOIN public.user_roles ur ON ur.user_id=u.id
    WHERE lower(u.email)=normalized_email AND ur.role::text='super_admin'
  ) THEN
    RAISE EXCEPTION 'Le compte super administrateur ne peut pas être remplacé';
  END IF;
  INSERT INTO public.app_admin_invitations(invitation_id,email,role_id,invited_by)
  VALUES(trim(_invitation_id),normalized_email,_role_id,auth.uid())
  ON CONFLICT(invitation_id) DO UPDATE
    SET email=EXCLUDED.email,role_id=EXCLUDED.role_id,invited_by=EXCLUDED.invited_by,
        created_at=now(),expires_at=now()+interval '7 days',
        status='pending',accepted_at=NULL,accepted_by=NULL,cancelled_at=NULL
    WHERE public.app_admin_invitations.status <> 'accepted';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cette invitation a déjà été acceptée';
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.lister_invitations_admin()
RETURNS TABLE(
  invitation_id text,email text,role_id uuid,role_name text,
  created_at timestamptz,expires_at timestamptz,status text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
  SELECT i.invitation_id,i.email,i.role_id,r.name,i.created_at,i.expires_at,
    CASE WHEN i.status='pending' AND i.expires_at<=now() THEN 'expired' ELSE i.status END
  FROM public.app_admin_invitations i
  JOIN public.app_roles r ON r.id=i.role_id
  WHERE auth.uid() IS NOT NULL AND public.has_permission(auth.uid(),'roles.manage')
  ORDER BY i.created_at DESC
  LIMIT 100
$function$;

CREATE OR REPLACE FUNCTION public.obtenir_invitation_admin(_invitation_id text)
RETURNS TABLE(email text,role_name text,expires_at timestamptz,status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
  SELECT i.email,r.name,i.expires_at,
    CASE WHEN i.status='pending' AND i.expires_at<=now() THEN 'expired' ELSE i.status END
  FROM public.app_admin_invitations i
  JOIN public.app_roles r ON r.id=i.role_id
  WHERE i.invitation_id=_invitation_id
  LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.annuler_invitation_admin(_invitation_id text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'roles.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante';
  END IF;
  UPDATE public.app_admin_invitations
  SET status='cancelled',cancelled_at=now()
  WHERE invitation_id=_invitation_id AND status='pending' AND expires_at>now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation introuvable ou déjà clôturée'; END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.accepter_invitation_admin(_invitation_id text,_username text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,neon_auth,pg_temp
AS $function$
DECLARE
  current_email text;
  email_verified boolean;
  target_user uuid;
  target_role uuid;
  invite_email text;
  invite_status text;
BEGIN
  target_user := auth.uid();
  IF target_user IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT lower(u.email),u."emailVerified"
    INTO current_email,email_verified
  FROM neon_auth."user" u WHERE u.id=target_user;
  IF current_email IS NULL OR email_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'L’adresse e-mail doit être vérifiée avant activation';
  END IF;
  IF trim(COALESCE(_username,'')) !~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$' THEN
    RAISE EXCEPTION 'Le nom d’utilisateur doit contenir 3 à 40 caractères autorisés';
  END IF;
  SELECT i.email,i.role_id,i.status
    INTO invite_email,target_role,invite_status
  FROM public.app_admin_invitations i
  WHERE i.invitation_id=_invitation_id AND i.expires_at>now()
  FOR UPDATE;
  IF invite_email IS NULL OR invite_status <> 'pending' OR invite_email <> current_email THEN
    RAISE EXCEPTION 'Invitation invalide, expirée, déjà utilisée ou destinée à une autre adresse';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=target_user AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Le super administrateur ne peut pas être invité comme compte secondaire';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.app_roles WHERE id=target_role AND active=true AND role_key<>'super_admin') THEN
    RAISE EXCEPTION 'Le rôle attribué n’est plus disponible';
  END IF;
  INSERT INTO public.user_profiles(user_id,username)
  VALUES(target_user,trim(_username))
  ON CONFLICT(user_id) DO UPDATE SET username=EXCLUDED.username,updated_at=now();
  DELETE FROM public.user_role_assignments WHERE user_id=target_user;
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by)
  VALUES(target_user,target_role,(SELECT invited_by FROM public.app_admin_invitations WHERE invitation_id=_invitation_id));
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id=target_user AND role::text IN ('super_admin','admin','bureau')
  ) THEN
    INSERT INTO public.user_roles(user_id,role)
    SELECT target_user,'bureau'::public.app_role
    WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=target_user AND role::text='bureau');
  END IF;
  UPDATE public.app_admin_invitations
  SET status='accepted',accepted_at=now(),accepted_by=target_user
  WHERE invitation_id=_invitation_id AND status='pending';
END
$function$;

REVOKE ALL ON FUNCTION public.lire_organisation_invitation() FROM PUBLIC,anonymous;
REVOKE ALL ON FUNCTION public.enregistrer_organisation_invitation(text) FROM PUBLIC,anonymous;
REVOKE ALL ON FUNCTION public.enregistrer_invitation_admin(text,text,uuid) FROM PUBLIC,anonymous;
REVOKE ALL ON FUNCTION public.lister_invitations_admin() FROM PUBLIC,anonymous;
REVOKE ALL ON FUNCTION public.obtenir_invitation_admin(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.annuler_invitation_admin(text) FROM PUBLIC,anonymous;
REVOKE ALL ON FUNCTION public.accepter_invitation_admin(text,text) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.lire_organisation_invitation() TO authenticated;
GRANT EXECUTE ON FUNCTION public.enregistrer_organisation_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enregistrer_invitation_admin(text,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lister_invitations_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.obtenir_invitation_admin(text) TO anonymous,authenticated;
GRANT EXECUTE ON FUNCTION public.annuler_invitation_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accepter_invitation_admin(text,text) TO authenticated;
