-- 0031 : intégrité des notifications et des paiements.
-- Correction du canal in_app utilisé par preparer_notifications_carence().
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_delivery_channel_check;
--> statement-breakpoint
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_delivery_channel_check
  CHECK (delivery_channel IN ('sms', 'whatsapp', 'in_app'));
--> statement-breakpoint

-- Suppression d'un index unique strictement dupliqué.
DROP INDEX IF EXISTS public.notifications_relance_key_unique;
--> statement-breakpoint

-- Empêche l'enregistrement de paiements nuls, négatifs ou sans référence.
ALTER TABLE public.paiements
  DROP CONSTRAINT IF EXISTS paiements_montant_positif;
--> statement-breakpoint
ALTER TABLE public.paiements
  ADD CONSTRAINT paiements_montant_positif CHECK (montant > 0);
--> statement-breakpoint
ALTER TABLE public.paiements
  DROP CONSTRAINT IF EXISTS paiements_transaction_id_nonempty;
--> statement-breakpoint
ALTER TABLE public.paiements
  DROP CONSTRAINT IF EXISTS paiements_transaction_id_nonempty;
--> statement-breakpoint
ALTER TABLE public.paiements
  ADD CONSTRAINT paiements_transaction_id_nonempty
  CHECK (length(btrim(transaction_id)) > 0);
