-- Extension du dossier d'adhésion pour les adhérents résidant en Côte d'Ivoire ou dans la diaspora.
-- Les fonctions RPC de cette migration ont été appliquées sur Neon.
ALTER TABLE public.adhesions ADD COLUMN IF NOT EXISTS residence_type text NOT NULL DEFAULT 'ci', ADD COLUMN IF NOT EXISTS departement text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS pays_residence text NOT NULL DEFAULT 'Côte d’Ivoire';
