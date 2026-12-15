-- Les anciens dossiers peuvent contenir un numéro déjà attribué à la fiche couverte ; le tuteur conserve son numéro sur adhesions.
ALTER TABLE public.membres ALTER COLUMN numero_piece DROP NOT NULL;

-- Backfill des anciens dossiers en attente : le tuteur devient une fiche membre.
-- Si son numéro de pièce est déjà attribué à une autre fiche du dossier, il reste
-- conservé dans adhesions.tuteur_numero_piece et n'est pas dupliqué dans membres.numero_piece.
INSERT INTO public.membres (
  adhesion_id, nom, prenoms, date_naissance, lien, cle_identite,
  type_piece, numero_piece, carence_debut, inscrit_le, statut
)
SELECT
  a.id,
  a.nom,
  a.prenoms,
  NULL,
  'Tuteur',
  'legacy_tuteur|' || a.id::text,
  a.tuteur_type_piece,
  CASE
    WHEN coalesce(regexp_replace(upper(a.tuteur_numero_piece),'[^A-Z0-9]','','g'),'') = '' THEN NULL
    WHEN EXISTS (
      SELECT 1 FROM public.membres m
      WHERE regexp_replace(upper(m.numero_piece),'[^A-Z0-9]','','g')
        = regexp_replace(upper(a.tuteur_numero_piece),'[^A-Z0-9]','','g')
    ) THEN NULL
    ELSE a.tuteur_numero_piece
  END,
  coalesce(a.created_at::date,current_date),
  coalesce(a.created_at,now()),
  'actif'
FROM public.adhesions a
WHERE a.statut='attente_paiement'
  AND a.validation_statut='en_attente'
  AND coalesce(trim(a.nom),'') <> ''
  AND coalesce(trim(a.prenoms),'') <> ''
  AND NOT EXISTS (
    SELECT 1 FROM public.membres m
    WHERE m.adhesion_id=a.id AND m.lien='Tuteur'
  );

UPDATE public.adhesion_documents d
SET membre_id=m.id
FROM public.membres m
WHERE m.adhesion_id=d.adhesion_id
  AND m.lien='Tuteur'
  AND d.membre_id IS NULL
  AND d.document_type IN ('photo_tuteur','identite_tuteur_recto','identite_tuteur_verso');

WITH effectifs AS (
  SELECT a.id, count(m.id)::integer AS n
  FROM public.adhesions a
  JOIN public.membres m ON m.adhesion_id=a.id
  WHERE a.statut='attente_paiement'
    AND a.validation_statut='en_attente'
    AND a.effectif_total IS NULL
  GROUP BY a.id
)
UPDATE public.adhesions a
SET effectif_total=e.n,
    montant_adhesion=10000 + greatest(e.n-1,0)*5000,
    montant_carences=4000*e.n,
    formule=CASE WHEN e.n=1 THEN 'individuelle' WHEN e.n=2 THEN 'duo' ELSE 'famille' END
FROM effectifs e
WHERE a.id=e.id;
