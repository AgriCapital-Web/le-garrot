-- Rattachement sécurisé d'un compte authentifié à une demande d'adhésion.
CREATE OR REPLACE FUNCTION public.lier_compte_adhesion(_numero text, _telephone text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE v_id uuid; v_email text; v_numero text; v_validation text; v_created timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
 SELECT email INTO v_email FROM neon_auth."user" WHERE id=auth.uid();
 SELECT id,numero,validation_statut,created_at INTO v_id,v_numero,v_validation,v_created
 FROM public.adhesions
 WHERE numero=upper(trim(_numero))
  AND regexp_replace(telephone,'\D','','g')=regexp_replace(_telephone,'\D','','g')
  AND (user_id IS NULL OR user_id=auth.uid()) LIMIT 1;
 IF v_id IS NULL THEN RAISE EXCEPTION 'Référence ou téléphone incorrect, ou dossier déjà associé à un autre compte.'; END IF;
 UPDATE public.adhesions SET user_id=auth.uid(),email=COALESCE(email,v_email) WHERE id=v_id;
 UPDATE public.notifications SET user_id=auth.uid() WHERE adhesion_id=v_id AND user_id IS NULL;
 INSERT INTO public.user_roles(user_id,role,force_password_change) VALUES(auth.uid(),'adherent',false) ON CONFLICT(user_id,role) DO NOTHING;
 IF v_validation='valide' AND NOT EXISTS(SELECT 1 FROM public.notifications WHERE user_id=auth.uid() AND adhesion_id=v_id AND type='adhesion_validee') THEN
  INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,delivery_channel)
  VALUES(auth.uid(),v_id,'adhesion_validee','Adhésion validée','Votre demande d’adhésion '||v_numero||' a été validée par le bureau de la Mutuelle LE GARROT.',CASE WHEN regexp_replace(COALESCE((SELECT whatsapp FROM public.adhesions WHERE id=v_id),(SELECT telephone FROM public.adhesions WHERE id=v_id),''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END);
 END IF;
 INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,metadata,delivery_channel)
 SELECT auth.uid(),v_id,'reconstitution','Appel de reconstitution','Une reconstitution de '||to_char(r.montant_par_adherent,'FM999G999G999')||' FCFA est à régler depuis votre espace adhérent.',jsonb_build_object('reconstitution_id',r.id,'montant',r.montant_par_adherent),CASE WHEN regexp_replace(COALESCE((SELECT whatsapp FROM public.adhesions WHERE id=v_id),(SELECT telephone FROM public.adhesions WHERE id=v_id),''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END
 FROM public.reconstitutions r JOIN public.dossiers d ON d.id=r.dossier_id
 WHERE r.created_at>v_created AND d.adhesion_id<>v_id
  AND NOT EXISTS(SELECT 1 FROM public.paiements p WHERE p.adhesion_id=v_id AND p.lie_a=r.id)
  AND NOT EXISTS(SELECT 1 FROM public.notifications n WHERE n.user_id=auth.uid() AND n.metadata->>'reconstitution_id'=r.id::text);
 RETURN v_numero;
END;
$function$
;
