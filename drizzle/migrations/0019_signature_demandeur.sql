-- Autorise le dépôt de la signature du demandeur avec les autres pièces d’adhésion.
ALTER TABLE public.adhesion_documents DROP CONSTRAINT IF EXISTS adhesion_documents_type_check;
ALTER TABLE public.adhesion_documents ADD CONSTRAINT adhesion_documents_type_check CHECK (document_type = ANY (ARRAY['photo_tuteur'::text,'photo_membre'::text,'identite_tuteur_recto'::text,'identite_tuteur_verso'::text,'identite_membre_recto'::text,'identite_membre_verso'::text,'fiche_adhesion_pdf'::text,'signature_demandeur'::text]));
