-- LE GARROT — gestion complète des échanges et liens courts
ALTER TABLE public.garrot_comm_meetings
  ADD COLUMN IF NOT EXISTS room_code text;

UPDATE public.garrot_comm_meetings
SET room_code = lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
WHERE room_code IS NULL OR btrim(room_code) = '';

ALTER TABLE public.garrot_comm_meetings
  ALTER COLUMN room_code SET DEFAULT lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  ALTER COLUMN room_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS garrot_comm_meetings_room_code_uidx
  ON public.garrot_comm_meetings(room_code);

DROP POLICY IF EXISTS garrot_comm_meetings_delete ON public.garrot_comm_meetings;
CREATE POLICY garrot_comm_meetings_delete
  ON public.garrot_comm_meetings
  FOR DELETE TO authenticated
  USING (public.garrot_comm_can_access() AND created_by = (select auth.uid()));

GRANT DELETE ON public.garrot_comm_meetings TO authenticated;

CREATE OR REPLACE FUNCTION public.garrot_comm_remove_participant(_meeting_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_owner uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.garrot_comm_can_access() THEN
    RAISE EXCEPTION 'Accès Garrot_Comm non autorisé.';
  END IF;

  SELECT created_by INTO v_owner
  FROM public.garrot_comm_meetings
  WHERE id = _meeting_id;

  IF v_owner IS NULL OR v_owner <> auth.uid() THEN
    RAISE EXCEPTION 'Seul l’organisateur peut retirer un participant.';
  END IF;

  IF _user_id = auth.uid() THEN
    RAISE EXCEPTION 'L’organisateur ne peut pas se retirer lui-même.';
  END IF;

  UPDATE public.garrot_comm_participants
  SET left_at = now()
  WHERE meeting_id = _meeting_id
    AND user_id = _user_id
    AND left_at IS NULL;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO public.garrot_comm_signals(meeting_id, from_user, to_user, kind, payload)
  VALUES (_meeting_id, auth.uid(), _user_id, 'leave', jsonb_build_object('removed', true));

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.garrot_comm_remove_participant(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.garrot_comm_remove_participant(uuid, uuid) TO authenticated;
