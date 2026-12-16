-- Signature du demandeur jointe au dossier d’adhésion.
-- Les signatures sont conservées dans le même espace privé que les autres pièces.
ALTER TABLE public.adhesion_documents
  DROP CONSTRAINT IF EXISTS adhesion_documents_type_check;

ALTER TABLE public.adhesion_documents
  ADD CONSTRAINT adhesion_documents_type_check CHECK (
    document_type IN (
      'photo_tuteur',
      'identite_tuteur_recto',
      'identite_tuteur_verso',
      'identite_membre_recto',
      'identite_membre_verso',
      'fiche_adhesion_pdf',
      'signature_demandeur'
    )
  );
