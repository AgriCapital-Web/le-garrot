# Exécution LE GARROT — adhésion familiale
Date : 15 décembre 2026

## Décisions métier confirmées
- Le tuteur est inclus dans l’effectif tarifé et possède sa fiche membre.
- 1 personne : 10 000 FCFA d’adhésion + 4 000 FCFA de carences.
- 2 personnes : 15 000 FCFA + 8 000 FCFA.
- À partir de 3 personnes : +5 000 FCFA d’adhésion et +4 000 FCFA de carences par personne supplémentaire.
- Mensualité : 500 FCFA par personne.
- Une personne couverte est affichée au départ ; ajout autorisé après complétion des champs obligatoires.
- Les personnes couvertes n’ont ni portrait ni date de naissance.
- L’ayant droit ne fournit que nom, filiation, adresse et deux téléphones.

## Neon production
- Projet : withered-snow-46455003
- Branche de production : br-empty-morning-beb417e5
- Base : garrot
- Migration : drizzle/migrations/0008_adhesion_famille_identite.sql
- Statut : appliquée et vérifiée.
- Colonnes ajoutées : ayant_droit_filiation, effectif_total, montant_adhesion, montant_carences.
- date_naissance rendue nullable.
- Formule famille autorisée.
- Index de recherche des pièces, index unique normalisé et index documents ajoutés.
- RPC de création, liaison compte et vérification publique remplacées.
- Données constatées après migration : 1 adhésion, 1 membre, 4 documents.

## Test métier isolé
- 1 tuteur + 3 personnes couvertes.
- Résultat : effectif 4 ; adhésion 25 000 FCFA ; carences 16 000 FCFA.
- 4 fiches membres créées et 9 documents associés.
- Appel répété avec le même UUID : aucun doublon d’adhésion.
- Dossier de test supprimé de l’environnement de test après vérification.

## Modifications applicatives de ce cycle
- Tarification dynamique et tests.
- Formulaire multi-personnes sans limite fixe de deux personnes.
- Tuteur compté dans l’effectif.
- Suppression des champs portrait/date de naissance pour les personnes couvertes.
- Filiation ajoutée pour l’ayant droit ; suppression de ses champs e-mail et documents.
- Upload des pièces en parallèle.
- Enregistrement Neon avant génération PDF asynchrone.
- Rattachement d’un compte possible avec le WhatsApp ou le téléphone secondaire.
- Message de bienvenue sur le tableau de bord après rattachement.

## Points restant à valider avant clôture
- Authentification : Neon Auth est actuellement e-mail + mot de passe. Les numéros sont acceptés pour rattacher le dossier, pas comme mot de passe. Le login ID + téléphone nécessite un choix sécurisé (mot de passe membre ou OTP SMS avec fournisseur raccordé).
- OCR : TextDetector natif en priorité, puis Tesseract.js en français/anglais chargé à la demande ; saisie manuelle conservée en secours.
- Vérifier le build et les tests du dépôt après commit.
- Vérifier le parcours réel dans un navigateur sur legarrot.ci.
- Compléter l’audit CRUD/export et les performances globales.
- Ne pas déclarer la livraison complète avant ces vérifications.
