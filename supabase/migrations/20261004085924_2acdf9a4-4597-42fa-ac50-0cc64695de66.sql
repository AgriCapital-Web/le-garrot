DROP POLICY IF EXISTS "auth_read_offre_formulaire_etapes" ON public.offre_formulaire_etapes;
CREATE POLICY "auth_read_offre_formulaire_etapes" ON public.offre_formulaire_etapes
FOR SELECT TO authenticated
USING (private.is_staff(auth.uid()));

DROP POLICY IF EXISTS "auth_read_offre_formulaire_documents" ON public.offre_formulaire_documents;
CREATE POLICY "auth_read_offre_formulaire_documents" ON public.offre_formulaire_documents
FOR SELECT TO authenticated
USING (private.is_staff(auth.uid()));

DROP POLICY IF EXISTS "auth_read_offre_formulaire_contrats" ON public.offre_formulaire_contrats;
CREATE POLICY "auth_read_offre_formulaire_contrats" ON public.offre_formulaire_contrats
FOR SELECT TO authenticated
USING (private.is_staff(auth.uid()));

DROP POLICY IF EXISTS "auth_manage_client_enquetes" ON public.client_enquetes;
CREATE POLICY "auth_manage_client_enquetes" ON public.client_enquetes
FOR ALL TO authenticated
USING (private.is_staff(auth.uid()) AND private.can_access_client(auth.uid(), client_id))
WITH CHECK (private.is_staff(auth.uid()) AND private.can_access_client(auth.uid(), client_id));

DROP POLICY IF EXISTS "Technical managers update visit media" ON public.rapports_visites_medias;
CREATE POLICY "Technical managers update visit media" ON public.rapports_visites_medias
FOR UPDATE TO authenticated
USING (private.has_role(auth.uid(), 'chef_equipe_technique') OR private.has_role(auth.uid(), 'responsable_operations') OR private.is_admin(auth.uid()))
WITH CHECK (private.has_role(auth.uid(), 'chef_equipe_technique') OR private.has_role(auth.uid(), 'responsable_operations') OR private.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Technical managers update visit reports" ON public.rapports_visites_techniques;
CREATE POLICY "Technical managers update visit reports" ON public.rapports_visites_techniques
FOR UPDATE TO authenticated
USING (private.has_role(auth.uid(), 'chef_equipe_technique') OR private.has_role(auth.uid(), 'responsable_operations') OR private.is_admin(auth.uid()))
WITH CHECK (private.has_role(auth.uid(), 'chef_equipe_technique') OR private.has_role(auth.uid(), 'responsable_operations') OR private.is_admin(auth.uid()));