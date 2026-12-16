-- LE GARROT 2.0 — Garrot_Comm
-- Messagerie privée du Bureau Exécutif et signalisation WebRTC pair-à-pair.
BEGIN;

INSERT INTO public.app_permissions(permission_key,module,label,description)
VALUES ('garrot_comm.access','garrot_comm','Accéder à Garrot_Comm','Messagerie interne, réunions et appels du Bureau Exécutif')
ON CONFLICT (permission_key) DO UPDATE
SET module=EXCLUDED.module,label=EXCLUDED.label,description=EXCLUDED.description;

INSERT INTO public.app_role_permissions(role_id,permission_key)
SELECT id,'garrot_comm.access'
FROM public.app_roles
WHERE role_key IN ('admin','bureau','communication','responsable_dossiers','responsable_prets','secretaire','tresorier','auditeur','super_admin')
ON CONFLICT (role_id,permission_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.garrot_comm_can_access()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=auth.uid() AND ur.role::text='super_admin')
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.app_roles ar ON ar.role_key=ur.role::text
      JOIN public.app_role_permissions rp ON rp.role_id=ar.id
      WHERE ur.user_id=auth.uid() AND rp.permission_key='garrot_comm.access'
    )
    OR EXISTS (
      SELECT 1 FROM public.user_role_assignments ura
      JOIN public.app_roles ar ON ar.id=ura.role_id AND ar.active=true
      JOIN public.app_role_permissions rp ON rp.role_id=ar.id
      WHERE ura.user_id=auth.uid() AND rp.permission_key='garrot_comm.access'
    )
  );
$$;

CREATE TABLE IF NOT EXISTS public.garrot_comm_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.garrot_comm_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.garrot_comm_channels(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  body text NOT NULL,
  reply_to uuid REFERENCES public.garrot_comm_messages(id) ON DELETE SET NULL,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT garrot_comm_message_body_length CHECK (char_length(body) BETWEEN 1 AND 8000)
);

CREATE TABLE IF NOT EXISTS public.garrot_comm_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid REFERENCES public.garrot_comm_messages(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  content_type text NOT NULL,
  byte_size integer NOT NULL,
  content_base64 text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT garrot_comm_file_size CHECK (byte_size BETWEEN 1 AND 5242880),
  CONSTRAINT garrot_comm_file_payload CHECK (octet_length(content_base64) <= 7200000)
);

CREATE TABLE IF NOT EXISTS public.garrot_comm_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.garrot_comm_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT garrot_comm_reaction_emoji CHECK (emoji IN ('👍','❤️','😂','👏','🙏','🎉','👀','💡')),
  UNIQUE(message_id,user_id,emoji)
);

CREATE TABLE IF NOT EXISTS public.garrot_comm_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  agenda text NOT NULL DEFAULT '',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','live','ended','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  ended_at timestamptz
);

ALTER TABLE public.garrot_comm_meetings ADD COLUMN IF NOT EXISTS media_mode text NOT NULL DEFAULT 'video' CHECK (media_mode IN ('audio','video'));

CREATE TABLE IF NOT EXISTS public.garrot_comm_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES public.garrot_comm_meetings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  UNIQUE(meeting_id,user_id)
);

CREATE TABLE IF NOT EXISTS public.garrot_comm_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES public.garrot_comm_meetings(id) ON DELETE CASCADE,
  from_user uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  to_user uuid REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('offer','answer','candidate','leave','moderate','hand','reaction','annotation','screen')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);


CREATE OR REPLACE FUNCTION public.garrot_comm_is_participant(_meeting_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public
AS $$
  SELECT public.garrot_comm_can_access() AND EXISTS (
    SELECT 1 FROM public.garrot_comm_participants p
    WHERE p.meeting_id=_meeting_id AND p.user_id=auth.uid() AND p.left_at IS NULL
  );
$$;


CREATE INDEX IF NOT EXISTS garrot_comm_messages_channel_created_idx ON public.garrot_comm_messages(channel_id,created_at DESC);
CREATE INDEX IF NOT EXISTS garrot_comm_files_message_idx ON public.garrot_comm_files(message_id);
CREATE INDEX IF NOT EXISTS garrot_comm_reactions_message_idx ON public.garrot_comm_reactions(message_id);
CREATE INDEX IF NOT EXISTS garrot_comm_meetings_schedule_idx ON public.garrot_comm_meetings(scheduled_at DESC);
CREATE INDEX IF NOT EXISTS garrot_comm_participants_meeting_idx ON public.garrot_comm_participants(meeting_id,joined_at);
CREATE INDEX IF NOT EXISTS garrot_comm_signals_meeting_created_idx ON public.garrot_comm_signals(meeting_id,created_at);
CREATE INDEX IF NOT EXISTS garrot_comm_signals_to_user_idx ON public.garrot_comm_signals(to_user,created_at);

ALTER TABLE public.garrot_comm_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garrot_comm_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garrot_comm_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garrot_comm_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garrot_comm_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garrot_comm_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garrot_comm_signals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS garrot_comm_channels_read ON public.garrot_comm_channels;
CREATE POLICY garrot_comm_channels_read ON public.garrot_comm_channels FOR SELECT TO authenticated USING (public.garrot_comm_can_access());

DROP POLICY IF EXISTS garrot_comm_messages_read ON public.garrot_comm_messages;
CREATE POLICY garrot_comm_messages_read ON public.garrot_comm_messages FOR SELECT TO authenticated USING (public.garrot_comm_can_access());
DROP POLICY IF EXISTS garrot_comm_messages_insert ON public.garrot_comm_messages;
CREATE POLICY garrot_comm_messages_insert ON public.garrot_comm_messages FOR INSERT TO authenticated WITH CHECK (public.garrot_comm_can_access() AND author_id=auth.uid());
DROP POLICY IF EXISTS garrot_comm_messages_update ON public.garrot_comm_messages;
CREATE POLICY garrot_comm_messages_update ON public.garrot_comm_messages FOR UPDATE TO authenticated USING (public.garrot_comm_can_access() AND author_id=auth.uid()) WITH CHECK (public.garrot_comm_can_access() AND author_id=auth.uid());

DROP POLICY IF EXISTS garrot_comm_files_read ON public.garrot_comm_files;
CREATE POLICY garrot_comm_files_read ON public.garrot_comm_files FOR SELECT TO authenticated USING (public.garrot_comm_can_access());
DROP POLICY IF EXISTS garrot_comm_files_insert ON public.garrot_comm_files;
CREATE POLICY garrot_comm_files_insert ON public.garrot_comm_files FOR INSERT TO authenticated WITH CHECK (public.garrot_comm_can_access() AND uploaded_by=auth.uid());
DROP POLICY IF EXISTS garrot_comm_files_update ON public.garrot_comm_files;
CREATE POLICY garrot_comm_files_update ON public.garrot_comm_files FOR UPDATE TO authenticated USING (public.garrot_comm_can_access() AND uploaded_by=auth.uid()) WITH CHECK (public.garrot_comm_can_access() AND uploaded_by=auth.uid());

DROP POLICY IF EXISTS garrot_comm_reactions_read ON public.garrot_comm_reactions;
CREATE POLICY garrot_comm_reactions_read ON public.garrot_comm_reactions FOR SELECT TO authenticated USING (public.garrot_comm_can_access());
DROP POLICY IF EXISTS garrot_comm_reactions_insert ON public.garrot_comm_reactions;
CREATE POLICY garrot_comm_reactions_insert ON public.garrot_comm_reactions FOR INSERT TO authenticated WITH CHECK (public.garrot_comm_can_access() AND user_id=auth.uid());
DROP POLICY IF EXISTS garrot_comm_reactions_delete ON public.garrot_comm_reactions;
CREATE POLICY garrot_comm_reactions_delete ON public.garrot_comm_reactions FOR DELETE TO authenticated USING (public.garrot_comm_can_access() AND user_id=auth.uid());

DROP POLICY IF EXISTS garrot_comm_meetings_read ON public.garrot_comm_meetings;
CREATE POLICY garrot_comm_meetings_read ON public.garrot_comm_meetings FOR SELECT TO authenticated USING (public.garrot_comm_can_access());
DROP POLICY IF EXISTS garrot_comm_meetings_insert ON public.garrot_comm_meetings;
CREATE POLICY garrot_comm_meetings_insert ON public.garrot_comm_meetings FOR INSERT TO authenticated WITH CHECK (public.garrot_comm_can_access() AND created_by=auth.uid());
DROP POLICY IF EXISTS garrot_comm_meetings_update ON public.garrot_comm_meetings;
CREATE POLICY garrot_comm_meetings_update ON public.garrot_comm_meetings FOR UPDATE TO authenticated USING (public.garrot_comm_can_access() AND (created_by=auth.uid() OR public.garrot_comm_is_participant(id))) WITH CHECK (public.garrot_comm_can_access());

DROP POLICY IF EXISTS garrot_comm_participants_read ON public.garrot_comm_participants;
CREATE POLICY garrot_comm_participants_read ON public.garrot_comm_participants FOR SELECT TO authenticated USING (public.garrot_comm_is_participant(meeting_id) OR public.garrot_comm_can_access());
DROP POLICY IF EXISTS garrot_comm_participants_insert ON public.garrot_comm_participants;
CREATE POLICY garrot_comm_participants_insert ON public.garrot_comm_participants FOR INSERT TO authenticated WITH CHECK (public.garrot_comm_can_access() AND user_id=auth.uid());
DROP POLICY IF EXISTS garrot_comm_participants_update ON public.garrot_comm_participants;
CREATE POLICY garrot_comm_participants_update ON public.garrot_comm_participants FOR UPDATE TO authenticated USING (public.garrot_comm_can_access() AND user_id=auth.uid()) WITH CHECK (public.garrot_comm_can_access() AND user_id=auth.uid());

DROP POLICY IF EXISTS garrot_comm_signals_read ON public.garrot_comm_signals;
CREATE POLICY garrot_comm_signals_read ON public.garrot_comm_signals FOR SELECT TO authenticated USING (public.garrot_comm_is_participant(meeting_id));
DROP POLICY IF EXISTS garrot_comm_signals_insert ON public.garrot_comm_signals;
CREATE POLICY garrot_comm_signals_insert ON public.garrot_comm_signals FOR INSERT TO authenticated WITH CHECK (public.garrot_comm_is_participant(meeting_id) AND from_user=auth.uid());

REVOKE ALL PRIVILEGES ON TABLE public.garrot_comm_channels,public.garrot_comm_messages,public.garrot_comm_files,public.garrot_comm_reactions,public.garrot_comm_meetings,public.garrot_comm_participants,public.garrot_comm_signals FROM PUBLIC,anonymous;
GRANT SELECT ON public.garrot_comm_channels,public.garrot_comm_messages,public.garrot_comm_files,public.garrot_comm_reactions,public.garrot_comm_meetings,public.garrot_comm_participants,public.garrot_comm_signals TO authenticated;
GRANT INSERT,UPDATE ON public.garrot_comm_messages,public.garrot_comm_files,public.garrot_comm_meetings,public.garrot_comm_participants TO authenticated;
GRANT INSERT,DELETE ON public.garrot_comm_reactions TO authenticated;
GRANT INSERT ON public.garrot_comm_signals TO authenticated;
GRANT EXECUTE ON FUNCTION public.garrot_comm_can_access() TO authenticated;
GRANT EXECUTE ON FUNCTION public.garrot_comm_is_participant(uuid) TO authenticated;

INSERT INTO public.garrot_comm_channels(slug,name,description)
VALUES ('bureau-executif','Bureau Exécutif','Espace de discussion et de coordination interne du Bureau Exécutif.')
ON CONFLICT (slug) DO NOTHING;

COMMIT;
