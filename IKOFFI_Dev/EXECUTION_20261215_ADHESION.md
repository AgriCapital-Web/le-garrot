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

## Archivage et retrait réversibles
- Migrations `0009_archivage_adhesions.sql` et `0010_backfill_legacy_tuteur.sql` appliquées et vérifiées sur Neon production.
- RPC `archiver_adhesion` : réservé au bureau ; archive uniquement une demande en attente, non validée, sans paiement, dossier ni prêt ; conserve les documents et retire les fiches associées.
- RPC `retirer_membre` : réservé au bureau ; retrait d’une personne couverte uniquement avant paiement et sans dossier décès ; le tuteur ne peut pas être retiré seul.
- Tests exécutés sur environnement isolé avec un compte bureau : archivage et retrait confirmés, motifs conservés, aucune suppression physique.

## Backfill des dossiers historiques
- Le tuteur est créé comme fiche membre dans les anciens dossiers en attente qui n’en possédaient pas.
- Les pièces tuteur sont rattachées à cette fiche.
- Si le numéro de pièce tuteur est déjà utilisé par une autre fiche, il reste dans `adhesions.tuteur_numero_piece` et n’est pas dupliqué dans `membres.numero_piece`.
- Le dossier `GAR-00003` est désormais cohérent : 2 membres dont 1 tuteur, 4 documents liés, formule duo, 15 000 FCFA d’adhésion et 8 000 FCFA de carences.

## Vérifications de build et de déploiement
- 16 tests Vitest réussis (2 fichiers).
- `tsc -b --pretty false` réussi sans erreur.
- Génération OG et build Vite réussis.
- Déploiement production READY : `dpl_4NsVd2YuRLBKPhxukorwQaMTC9v6` (commit `006c12e8e2e40929d2b96c7bf24ad35456b23563`).
- Aucun runtime error relevé dans les 15 minutes de contrôle.

## Points restant à clôturer
- Recette manuelle dans un navigateur réel, dont l’OCR sur des documents réels et le parcours d’activation complet.
- Neon Auth reste e-mail + mot de passe. WhatsApp et téléphone secondaire sont acceptés pour rattacher le dossier, pas pour se connecter seuls. Le login ID + OTP WhatsApp via Senndo n’est pas encore raccordé à LE GARROT ; le projet Vercel n’a pas de variables Senndo. Respecter la règle existante : session Senndo connectée, jamais de fallback SMS.
- Retrait/archivage réversibles ajoutés et testés sur la branche isolée : retrait d’une personne couverte uniquement avant paiement et sans dossier décès ; archivage d’une demande en attente sans historique financier. Le tuteur ne peut pas être retiré seul. Les adhésions validées suivent le remplacement. Aucun effacement physique.
- L’audit CRUD/export et performance globale doit être achevé avant de déclarer la livraison complète.
