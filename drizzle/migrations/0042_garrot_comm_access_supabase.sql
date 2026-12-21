-- Accès à Garrot_Comm réservé aux comptes Bureau actifs et aux super-administrateurs.
-- Le contrôle ne dépend plus de la permission historique garrot_comm.access.
CREATE OR REPLACE FUNCTION public.garrot_comm_can_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role::text IN ('bureau', 'super_admin')
    );
$$;

REVOKE ALL ON FUNCTION public.garrot_comm_can_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.garrot_comm_can_access() TO authenticated;

-- Active les événements Realtime des échanges et des réunions dans Supabase.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='garrot_comm_messages') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.garrot_comm_messages;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='garrot_comm_files') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.garrot_comm_files;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='garrot_comm_reactions') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.garrot_comm_reactions;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='garrot_comm_meetings') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.garrot_comm_meetings;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='garrot_comm_participants') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.garrot_comm_participants;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='garrot_comm_signals') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.garrot_comm_signals;
    END IF;
  END IF;
END
$$;
