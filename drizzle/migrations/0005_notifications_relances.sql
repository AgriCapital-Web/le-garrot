-- Notifications de validation, reconstitution et relances quotidiennes.
CREATE OR REPLACE FUNCTION public.notifier_adhesion_validee()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN IF NEW.validation_statut='valide' AND OLD.validation_statut IS DISTINCT FROM 'valide' THEN INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,delivery_channel) VALUES(NEW.user_id,NEW.id,'adhesion_validee','Adhésion validée','Votre demande d’adhésion '||NEW.numero||' a été validée par le bureau de la Mutuelle LE GARROT.',CASE WHEN regexp_replace(COALESCE(NEW.whatsapp,NEW.telephone,''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END); END IF; RETURN NEW; END; $function$
;
CREATE OR REPLACE FUNCTION public.notifier_reconstitution()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE v_beneficiaire uuid; v_adhesion record; BEGIN SELECT adhesion_id INTO v_beneficiaire FROM public.dossiers WHERE id=NEW.dossier_id; FOR v_adhesion IN SELECT a.id,a.user_id,a.numero,a.whatsapp,a.telephone FROM public.adhesions a WHERE a.statut='active' AND a.validation_statut='valide' AND a.id IS DISTINCT FROM v_beneficiaire AND public.montant_retard_adhesion(a.id)=0 LOOP INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,metadata,delivery_channel) VALUES(v_adhesion.user_id,v_adhesion.id,'reconstitution','Nouvel appel de reconstitution','Un appel de reconstitution de '||to_char(NEW.montant_par_adherent,'FM999G999G999')||' FCFA est ouvert pour la Mutuelle LE GARROT. Vous pouvez le régler depuis votre espace adhérent.',jsonb_build_object('reconstitution_id',NEW.id,'montant',NEW.montant_par_adherent),CASE WHEN regexp_replace(COALESCE(v_adhesion.whatsapp,v_adhesion.telephone,''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END); END LOOP; RETURN NEW; END; $function$
;
CREATE OR REPLACE FUNCTION public.preparer_relances_quotidiennes()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE v_count integer; BEGIN IF NOT public.est_bureau() THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF; INSERT INTO public.relances(adhesion_id,canal,motif,cle_automatique,statut) SELECT a.id,CASE WHEN regexp_replace(COALESCE(a.whatsapp,a.telephone,''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END,'Bonjour '||a.prenoms||', LE GARROT vous rappelle un retard de '||to_char(public.montant_retard_adhesion(a.id),'FM999G999G999')||' FCFA (dossier '||a.numero||'). Merci de régulariser.','quotidienne:'||current_date::text||':'||a.id::text,'a_envoyer' FROM public.adhesions a WHERE a.statut='active' AND a.validation_statut='valide' AND public.montant_retard_adhesion(a.id)>0 ON CONFLICT(cle_automatique) WHERE cle_automatique IS NOT NULL DO NOTHING; GET DIAGNOSTICS v_count=ROW_COUNT; INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,delivery_channel,metadata) SELECT a.user_id,a.id,'relance','Rappel de cotisation','Bonjour '||a.prenoms||', LE GARROT vous rappelle un retard de '||to_char(public.montant_retard_adhesion(a.id),'FM999G999G999')||' FCFA (dossier '||a.numero||'). Merci de régulariser.',CASE WHEN regexp_replace(COALESCE(a.whatsapp,a.telephone,''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END,jsonb_build_object('cle_automatique','quotidienne:'||current_date::text||':'||a.id::text) FROM public.adhesions a WHERE a.statut='active' AND a.validation_statut='valide' AND public.montant_retard_adhesion(a.id)>0 ON CONFLICT DO NOTHING; RETURN v_count; END; $function$
;
DROP TRIGGER IF EXISTS adhesion_validation_notification ON public.adhesions;
CREATE TRIGGER adhesion_validation_notification AFTER UPDATE ON public.adhesions
FOR EACH ROW EXECUTE FUNCTION public.notifier_adhesion_validee();
DROP TRIGGER IF EXISTS reconstitution_notification ON public.reconstitutions;
CREATE TRIGGER reconstitution_notification AFTER INSERT ON public.reconstitutions
FOR EACH ROW EXECUTE FUNCTION public.notifier_reconstitution();
