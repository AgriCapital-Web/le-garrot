ALTER TABLE public.paiements
  ADD COLUMN IF NOT EXISTS souscripteur_id uuid,
  ADD COLUMN IF NOT EXISTS agriplan_client_id uuid,
  ADD COLUMN IF NOT EXISTS agriplan_vente_id uuid,
  ADD COLUMN IF NOT EXISTS agriplan_echeance_id uuid;

CREATE INDEX IF NOT EXISTS idx_paiements_souscripteur_id ON public.paiements (souscripteur_id);
CREATE INDEX IF NOT EXISTS idx_paiements_agriplan_client_id ON public.paiements (agriplan_client_id);
CREATE INDEX IF NOT EXISTS idx_paiements_agriplan_vente_id ON public.paiements (agriplan_vente_id);
CREATE INDEX IF NOT EXISTS idx_paiements_agriplan_echeance_id ON public.paiements (agriplan_echeance_id);