-- 0035 : limitation des RPC administratifs et des fonctions de déclenchement.
-- Les opérations du Bureau exigent une session authentifiée ; les triggers ne sont pas des RPC publiques.
REVOKE ALL ON FUNCTION public.annuler_pret_bureau(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.annuler_pret_bureau(uuid,text) TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.creer_compte_bureau_direct(text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creer_compte_bureau_direct(text,text,text,uuid) TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.initialiser_role_adherent() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.initialiser_role_adherent() TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.lister_comptes_bureau() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lister_comptes_bureau() TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.modifier_adhesion_bureau(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.modifier_adhesion_bureau(uuid,jsonb) TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.modifier_membre_bureau(uuid,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.modifier_membre_bureau(uuid,text,text,text,text,text) TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.restaurer_adhesion(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restaurer_adhesion(uuid) TO authenticated;
--> statement-breakpoint

REVOKE ALL ON FUNCTION public.actualites_set_updated_at() FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.cloturer_notification_reconstitution() FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.creer_reconstitutions_apres_deces() FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.notifier_adhesion_validee() FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.notifier_reconstitution() FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.verifier_demande_pret() FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.verifier_dossier() FROM PUBLIC, anonymous, authenticated;
