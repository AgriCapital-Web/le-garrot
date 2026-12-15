-- LE GARROT : rôles configurables et permissions granulaires.
-- Migration additive : conserve les rôles historiques pendant la transition.
CREATE TABLE IF NOT EXISTS public.app_permissions (
  permission_key text PRIMARY KEY,
  module text NOT NULL,
  label text NOT NULL,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.app_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  system_role boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_roles_key_format CHECK (role_key ~ '^[a-z][a-z0-9_]{1,47}$')
);

CREATE TABLE IF NOT EXISTS public.app_role_permissions (
  role_id uuid NOT NULL REFERENCES public.app_roles(id) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.app_permissions(permission_key) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_key)
);

CREATE TABLE IF NOT EXISTS public.user_role_assignments (
  user_id uuid NOT NULL,
  role_id uuid NOT NULL REFERENCES public.app_roles(id) ON DELETE RESTRICT,
  assigned_by uuid,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

CREATE INDEX IF NOT EXISTS user_role_assignments_role_idx ON public.user_role_assignments(role_id);
CREATE INDEX IF NOT EXISTS app_role_permissions_permission_idx ON public.app_role_permissions(permission_key);

ALTER TABLE public.app_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.app_permissions, public.app_roles, public.app_role_permissions, public.user_role_assignments FROM PUBLIC, anonymous;
GRANT SELECT ON public.app_permissions, public.app_roles, public.app_role_permissions TO authenticated;
GRANT SELECT ON public.user_role_assignments TO authenticated;

INSERT INTO public.app_permissions(permission_key,module,label,description) VALUES
('dashboard.view','dashboard','Consulter le tableau de bord','Accéder aux indicateurs de pilotage'),
('adhesions.view','adhesions','Consulter les adhésions','Voir les demandes et dossiers'),
('adhesions.create','adhesions','Créer une adhésion','Créer un dossier administratif'),
('adhesions.update','adhesions','Modifier une adhésion','Modifier les informations autorisées'),
('adhesions.validate','adhesions','Valider ou refuser une adhésion','Prendre une décision sur une demande'),
('members.view','members','Consulter les adhérents','Accéder au registre des adhérents'),
('members.update','members','Modifier les adhérents','Mettre à jour les fiches adhérents'),
('payments.view','payments','Consulter les paiements','Voir les opérations financières'),
('payments.manage','payments','Gérer les paiements','Enregistrer et régulariser les opérations autorisées'),
('contributions.view','contributions','Consulter les cotisations','Suivre carences et reconstitutions'),
('contributions.manage','contributions','Gérer les cotisations','Traiter les opérations de cotisation'),
('deaths.view','deaths','Consulter les dossiers décès','Accéder aux déclarations et pièces'),
('deaths.manage','deaths','Traiter les dossiers décès','Vérifier et statuer sur les dossiers'),
('loans.view','loans','Consulter les prêts','Voir les demandes de prêts'),
('loans.manage','loans','Gérer les prêts','Traiter les demandes de prêts'),
('communication.view','communication','Consulter la communication','Voir les actualités et notifications'),
('communication.manage','communication','Gérer la communication','Publier les actualités et notifications'),
('reports.view','reports','Consulter les rapports','Accéder aux statistiques et rapports'),
('reports.export','reports','Exporter les rapports','Télécharger les données autorisées'),
('users.view','users','Consulter les utilisateurs','Voir les comptes et leurs rôles'),
('users.manage','users','Gérer les utilisateurs','Attribuer ou retirer les rôles'),
('roles.manage','roles','Gérer les rôles et permissions','Créer et configurer des rôles personnalisés'),
('audit.view','audit','Consulter le journal d’activité','Contrôler les opérations enregistrées')
ON CONFLICT (permission_key) DO UPDATE SET module=EXCLUDED.module,label=EXCLUDED.label,description=EXCLUDED.description;

INSERT INTO public.app_roles(role_key,name,description,system_role) VALUES
('super_admin','Super administrateur','Accès intégral, y compris la configuration des accès.',true),
('admin','Administrateur','Administration générale selon les permissions attribuées.',true),
('secretaire','Secrétaire','Gestion administrative des adhésions et des adhérents.',true),
('tresorier','Trésorier','Gestion financière et suivi des cotisations.',true),
('responsable_dossiers','Responsable des dossiers','Traitement des déclarations de décès et dossiers associés.',true),
('responsable_prets','Responsable des prêts','Traitement des demandes de prêts.',true),
('communication','Responsable communication','Gestion des actualités et notifications.',true),
('auditeur','Auditeur','Consultation et contrôle sans modification.',true)
ON CONFLICT (role_key) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,system_role=true;

-- Matrice initiale des rôles prédéfinis. Le super administrateur reste toujours intégral.
WITH matrix(role_key,permission_key) AS (
  SELECT 'admin', unnest(ARRAY[
    'dashboard.view','adhesions.view','adhesions.create','adhesions.update','adhesions.validate',
    'members.view','members.update','payments.view','payments.manage','contributions.view',
    'contributions.manage','deaths.view','deaths.manage','loans.view','loans.manage',
    'communication.view','communication.manage','reports.view','reports.export',
    'users.view','audit.view'
  ])
  UNION ALL SELECT 'secretaire', unnest(ARRAY['dashboard.view','adhesions.view','adhesions.create','adhesions.update','adhesions.validate','members.view','members.update','deaths.view','communication.view'])
  UNION ALL SELECT 'tresorier', unnest(ARRAY['dashboard.view','members.view','payments.view','payments.manage','contributions.view','contributions.manage','reports.view','reports.export'])
  UNION ALL SELECT 'responsable_dossiers', unnest(ARRAY['dashboard.view','members.view','deaths.view','deaths.manage'])
  UNION ALL SELECT 'responsable_prets', unnest(ARRAY['dashboard.view','members.view','loans.view','loans.manage'])
  UNION ALL SELECT 'communication', unnest(ARRAY['dashboard.view','communication.view','communication.manage'])
  UNION ALL SELECT 'auditeur', unnest(ARRAY['dashboard.view','adhesions.view','members.view','payments.view','contributions.view','deaths.view','loans.view','reports.view','audit.view'])
)
INSERT INTO public.app_role_permissions(role_id,permission_key)
SELECT r.id,m.permission_key FROM matrix m JOIN public.app_roles r ON r.role_key=m.role_key
ON CONFLICT DO NOTHING;

-- Conserver la compatibilité des comptes existants en les rattachant à leurs rôles correspondants.
INSERT INTO public.user_role_assignments(user_id,role_id)
SELECT ur.user_id,r.id
FROM public.user_roles ur
JOIN public.app_roles r ON r.role_key=ur.role::text
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT CASE
    WHEN _user_id IS NULL OR _permission_key IS NULL THEN false
    WHEN EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=_user_id AND ur.role::text='super_admin') THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.user_role_assignments ura
      JOIN public.app_roles r ON r.id=ura.role_id AND r.active=true
      JOIN public.app_role_permissions rp ON rp.role_id=r.id
      WHERE ura.user_id=_user_id AND rp.permission_key=_permission_key
    )
  END
$function$;

CREATE OR REPLACE FUNCTION public.lister_roles_autorises()
RETURNS TABLE(id uuid,role_key text,name text,description text,system_role boolean,active boolean,permissions text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
  SELECT r.id,r.role_key,r.name,r.description,r.system_role,r.active,
         COALESCE(array_agg(rp.permission_key) FILTER (WHERE rp.permission_key IS NOT NULL),ARRAY[]::text[])
  FROM public.app_roles r
  LEFT JOIN public.app_role_permissions rp ON rp.role_id=r.id
  WHERE auth.uid() IS NOT NULL AND public.has_permission(auth.uid(),'roles.manage')
  GROUP BY r.id
  ORDER BY r.system_role DESC,r.name
$function$;

CREATE OR REPLACE FUNCTION public.enregistrer_role(_role_key text,_name text,_description text,_permissions text[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
DECLARE rid uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'roles.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante pour gérer les rôles';
  END IF;
  IF _role_key !~ '^[a-z][a-z0-9_]{1,47}$' OR length(trim(_name))=0 THEN
    RAISE EXCEPTION 'Identifiant ou nom de rôle invalide';
  END IF;
  IF EXISTS (SELECT 1 FROM public.app_roles WHERE role_key=_role_key AND system_role=true) THEN
    RAISE EXCEPTION 'Un rôle système ne peut pas être remplacé';
  END IF;
  IF EXISTS (SELECT 1 FROM public.app_roles WHERE role_key=_role_key) THEN
    UPDATE public.app_roles SET name=trim(_name),description=COALESCE(_description,''),updated_at=now()
    WHERE role_key=_role_key RETURNING id INTO rid;
  ELSE
    INSERT INTO public.app_roles(role_key,name,description,created_by)
    VALUES(_role_key,trim(_name),COALESCE(_description,''),auth.uid()) RETURNING id INTO rid;
  END IF;
  DELETE FROM public.app_role_permissions WHERE role_id=rid;
  INSERT INTO public.app_role_permissions(role_id,permission_key)
  SELECT rid,p FROM unnest(COALESCE(_permissions,ARRAY[]::text[])) p
  JOIN public.app_permissions ap ON ap.permission_key=p
  ON CONFLICT DO NOTHING;
  RETURN rid;
END
$function$;

CREATE OR REPLACE FUNCTION public.attribuer_role_personnalise(_user_id uuid,_role_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'users.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante pour gérer les utilisateurs';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.app_roles WHERE id=_role_id AND active=true) THEN
    RAISE EXCEPTION 'Rôle introuvable ou désactivé';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Le rôle super administrateur ne peut pas être modifié ici';
  END IF;
  INSERT INTO public.user_role_assignments(user_id,role_id,assigned_by)
  VALUES(_user_id,_role_id,auth.uid())
  ON CONFLICT(user_id,role_id) DO NOTHING;
  -- Le rôle historique bureau sert uniquement de porte d'entrée aux anciennes routes.
  INSERT INTO public.user_roles(user_id,role)
  SELECT _user_id,'bureau'::public.app_role
  WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text IN ('super_admin','admin','bureau'));
END
$function$;

CREATE OR REPLACE FUNCTION public.retirer_role_personnalise(_user_id uuid,_role_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'users.manage') THEN
    RAISE EXCEPTION 'Permission insuffisante pour gérer les utilisateurs';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='super_admin') THEN
    RAISE EXCEPTION 'Le rôle super administrateur ne peut pas être retiré ici';
  END IF;
  DELETE FROM public.user_role_assignments WHERE user_id=_user_id AND role_id=_role_id;
END
$function$;

REVOKE ALL ON FUNCTION public.has_permission(uuid,text) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.lister_roles_autorises() FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.lister_roles_autorises() TO authenticated;
REVOKE ALL ON FUNCTION public.enregistrer_role(text,text,text,text[]) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.enregistrer_role(text,text,text,text[]) TO authenticated;
REVOKE ALL ON FUNCTION public.attribuer_role_personnalise(uuid,uuid) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.attribuer_role_personnalise(uuid,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.retirer_role_personnalise(uuid,uuid) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.retirer_role_personnalise(uuid,uuid) TO authenticated;

CREATE POLICY "permissions catalogue lecture" ON public.app_permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY "roles lecture" ON public.app_roles FOR SELECT TO authenticated USING (public.has_permission(auth.uid(),'roles.manage'));
CREATE POLICY "permissions roles lecture" ON public.app_role_permissions FOR SELECT TO authenticated USING (public.has_permission(auth.uid(),'roles.manage'));
CREATE POLICY "affectations lecture" ON public.user_role_assignments FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.has_permission(auth.uid(),'users.view'));
