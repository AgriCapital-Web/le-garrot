-- Indexes ciblés pour les flux de notifications du membre et du Bureau Exécutif.
-- Accélère le chargement des dernières notifications d'une adhésion et le flux global BE.
CREATE INDEX IF NOT EXISTS notifications_adhesion_created_idx
  ON public.notifications (adhesion_id, created_at DESC)
  WHERE adhesion_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS notifications_created_idx
  ON public.notifications (created_at DESC);
