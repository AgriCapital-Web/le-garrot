-- 0038 : limitation des colonnes modifiables dans la messagerie interne.
-- Les utilisateurs ne peuvent plus réécrire les auteurs, propriétaires, contenus de fichiers ou métadonnées des réunions.
REVOKE UPDATE ON public.garrot_comm_meetings FROM authenticated;
GRANT UPDATE (status, started_at, ended_at) ON public.garrot_comm_meetings TO authenticated;
--> statement-breakpoint
REVOKE UPDATE ON public.garrot_comm_messages FROM authenticated;
GRANT UPDATE (body, edited_at) ON public.garrot_comm_messages TO authenticated;
--> statement-breakpoint
REVOKE UPDATE ON public.garrot_comm_files FROM authenticated;
GRANT UPDATE (message_id) ON public.garrot_comm_files TO authenticated;
--> statement-breakpoint
REVOKE UPDATE ON public.garrot_comm_participants FROM authenticated;
GRANT UPDATE (meeting_id, user_id, left_at) ON public.garrot_comm_participants TO authenticated;
