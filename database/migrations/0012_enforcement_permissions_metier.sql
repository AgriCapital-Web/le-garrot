-- Appliquer les permissions métier dans les politiques RLS et les RPC sensibles.
-- Les droits des adhérents sur leurs propres dossiers restent inchangés.

DROP POLICY IF EXISTS "voir adhesions" ON public.adhesions;
CREATE POLICY "voir adhesions" ON public.adhesions FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.has_permission(auth.uid(),'adhesions.view'));
DROP POLICY IF EXISTS "maj adhesion bureau" ON public.adhesions;
CREATE POLICY "maj adhesion bureau" ON public.adhesions FOR UPDATE TO authenticated
USING (public.has_permission(auth.uid(),'adhesions.update') OR public.has_permission(auth.uid(),'adhesions.validate'))
WITH CHECK (public.has_permission(auth.uid(),'adhesions.update') OR public.has_permission(auth.uid(),'adhesions.validate'));

DROP POLICY IF EXISTS "voir membres" ON public.membres;
CREATE POLICY "voir membres" ON public.membres FOR SELECT TO authenticated
USING (adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) OR public.has_permission(auth.uid(),'members.view'));
DROP POLICY IF EXISTS "maj membre bureau" ON public.membres;
CREATE POLICY "maj membre bureau" ON public.membres FOR UPDATE TO authenticated
USING (public.has_permission(auth.uid(),'members.update'))
WITH CHECK (public.has_permission(auth.uid(),'members.update'));
DROP POLICY IF EXISTS "ajouter membre" ON public.membres;
CREATE POLICY "ajouter membre" ON public.membres FOR INSERT TO authenticated
WITH CHECK ((adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) AND carences_payees=0 AND statut='actif') OR public.has_permission(auth.uid(),'members.update'));

DROP POLICY IF EXISTS "voir paiements" ON public.paiements;
CREATE POLICY "voir paiements" ON public.paiements FOR SELECT TO authenticated
USING (adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) OR public.has_permission(auth.uid(),'payments.view'));

DROP POLICY IF EXISTS "voir dossiers" ON public.dossiers;
CREATE POLICY "voir dossiers" ON public.dossiers FOR SELECT TO authenticated
USING (adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) OR public.has_permission(auth.uid(),'deaths.view'));
DROP POLICY IF EXISTS "maj dossier bureau" ON public.dossiers;
CREATE POLICY "maj dossier bureau" ON public.dossiers FOR UPDATE TO authenticated
USING (public.has_permission(auth.uid(),'deaths.manage'))
WITH CHECK (public.has_permission(auth.uid(),'deaths.manage'));
DROP POLICY IF EXISTS "deposer dossier" ON public.dossiers;
CREATE POLICY "deposer dossier" ON public.dossiers FOR INSERT TO authenticated
WITH CHECK ((adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) AND etape='soumis') OR public.has_permission(auth.uid(),'deaths.manage'));

DROP POLICY IF EXISTS "voir prets" ON public.prets;
CREATE POLICY "voir prets" ON public.prets FOR SELECT TO authenticated
USING (adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) OR public.has_permission(auth.uid(),'loans.view'));
DROP POLICY IF EXISTS "maj pret bureau" ON public.prets;
CREATE POLICY "maj pret bureau" ON public.prets FOR UPDATE TO authenticated
USING (public.has_permission(auth.uid(),'loans.manage'))
WITH CHECK (public.has_permission(auth.uid(),'loans.manage'));
DROP POLICY IF EXISTS "demander pret" ON public.prets;
CREATE POLICY "demander pret" ON public.prets FOR INSERT TO authenticated
WITH CHECK ((adhesion_id IN (SELECT id FROM public.adhesions WHERE user_id=auth.uid()) AND statut='demande') OR public.has_permission(auth.uid(),'loans.manage'));

DROP POLICY IF EXISTS "voir reconstitutions" ON public.reconstitutions;
CREATE POLICY "voir reconstitutions" ON public.reconstitutions FOR SELECT TO authenticated
USING (
  public.has_permission(auth.uid(),'contributions.view')
  OR EXISTS (SELECT 1 FROM public.adhesions a WHERE a.id=reconstitutions.adhesion_id AND a.user_id=auth.uid())
  OR (adhesion_id IS NULL AND EXISTS (
    SELECT 1 FROM public.adhesions a JOIN public.dossiers d ON d.id=reconstitutions.dossier_id
    WHERE a.user_id=auth.uid() AND a.statut='active' AND reconstitutions.created_at>a.created_at AND d.adhesion_id<>a.id
  ))
);
DROP POLICY IF EXISTS "lancer reconstitution" ON public.reconstitutions;
CREATE POLICY "lancer reconstitution" ON public.reconstitutions FOR INSERT TO authenticated
WITH CHECK (public.has_permission(auth.uid(),'contributions.manage'));

DROP POLICY IF EXISTS "voir relances" ON public.relances;
CREATE POLICY "voir relances" ON public.relances FOR SELECT TO authenticated
USING (public.has_permission(auth.uid(),'contributions.manage'));
DROP POLICY IF EXISTS "noter relance" ON public.relances;
CREATE POLICY "noter relance" ON public.relances FOR INSERT TO authenticated
WITH CHECK (public.has_permission(auth.uid(),'contributions.manage'));

DROP POLICY IF EXISTS "actualites_bureau_read" ON public.actualites;
CREATE POLICY "actualites_bureau_read" ON public.actualites FOR SELECT TO authenticated
USING (public.has_permission(auth.uid(),'communication.manage'));
DROP POLICY IF EXISTS "actualites_bureau_insert" ON public.actualites;
CREATE POLICY "actualites_bureau_insert" ON public.actualites FOR INSERT TO authenticated
WITH CHECK (public.has_permission(auth.uid(),'communication.manage') AND cree_par=auth.uid());
DROP POLICY IF EXISTS "actualites_bureau_update" ON public.actualites;
CREATE POLICY "actualites_bureau_update" ON public.actualites FOR UPDATE TO authenticated
USING (public.has_permission(auth.uid(),'communication.manage'))
WITH CHECK (public.has_permission(auth.uid(),'communication.manage'));
DROP POLICY IF EXISTS "actualites_bureau_delete" ON public.actualites;
CREATE POLICY "actualites_bureau_delete" ON public.actualites FOR DELETE TO authenticated
USING (public.has_permission(auth.uid(),'communication.manage'));

DROP POLICY IF EXISTS "notifications_lire" ON public.notifications;
CREATE POLICY "notifications_lire" ON public.notifications FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.has_permission(auth.uid(),'communication.view'));
DROP POLICY IF EXISTS "notifications_update_bureau" ON public.notifications;
CREATE POLICY "notifications_update_bureau" ON public.notifications FOR UPDATE TO authenticated
USING (public.has_permission(auth.uid(),'communication.manage'))
WITH CHECK (public.has_permission(auth.uid(),'communication.manage'));

DROP POLICY IF EXISTS "journal_operations_bureau_read" ON public.journal_operations;
CREATE POLICY "journal_operations_bureau_read" ON public.journal_operations FOR SELECT TO authenticated
USING (public.has_permission(auth.uid(),'audit.view'));

DROP POLICY IF EXISTS "adhesion_documents_read" ON public.adhesion_documents;
CREATE POLICY "adhesion_documents_read" ON public.adhesion_documents FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.adhesions a WHERE a.id=adhesion_documents.adhesion_id
  AND (a.user_id=auth.uid() OR public.has_permission(auth.uid(),'adhesions.view'))
));

DROP POLICY IF EXISTS "Lire ses rôles" ON public.user_roles;
CREATE POLICY "Lire ses rôles" ON public.user_roles FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.has_permission(auth.uid(),'users.view'));

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.user_profiles TO authenticated;
DROP POLICY IF EXISTS user_profiles_self_read ON public.user_profiles;
CREATE POLICY user_profiles_self_read ON public.user_profiles FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.has_permission(auth.uid(),'users.view'));

-- Les fonctions métier sensibles contrôlent désormais le droit correspondant,
-- même lorsqu'elles sont appelées directement hors de l'interface.
DO $rbac$
DECLARE v record; v_def text; v_permission text;
BEGIN
  FOR v IN SELECT * FROM (VALUES
    ('annuler_pret_bureau','_pret_id uuid, _raison text','loans.manage'),
    ('archiver_adhesion','_adhesion_id uuid, _raison text','adhesions.update'),
    ('modifier_adhesion_bureau','_adhesion_id uuid, _patch jsonb','adhesions.update'),
    ('modifier_membre_bureau','_membre_id uuid, _nom text, _prenoms text, _type_piece text, _numero_piece text, _raison text','members.update'),
    ('remplacer_membre','_adhesion_id uuid, _ancien_id uuid, _membre jsonb','deaths.manage'),
    ('restaurer_adhesion','_adhesion_id uuid','adhesions.update'),
    ('retirer_membre','_membre_id uuid, _raison text','members.update'),
    ('valider_adhesion','_adhesion_id uuid, _decision text, _note text, _object_key text, _file_name text','adhesions.validate')
  ) AS x(proname,args,permission_key)
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=v.proname
      AND pg_get_function_identity_arguments(p.oid)=v.args;
    IF v_def IS NOT NULL THEN
      v_def := replace(v_def,'NOT public.est_bureau()','NOT public.has_permission(auth.uid(), '''||v.permission_key||''')');
      v_def := replace(v_def,'not public.est_bureau()','not public.has_permission(auth.uid(), '''||v.permission_key||''')');
      EXECUTE v_def;
    END IF;
  END LOOP;
END
$rbac$;
