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
- Connexion membre par identifiant d’adhésion + numéro WhatsApp ou secondaire.
- Aucun mot de passe, code OTP, SMS ou fournisseur externe de téléphone pour les membres.
- Vérification serveur, limitation des tentatives par IP et par couple identifiant/téléphone ; le numéro local ivoirien à 10 chiffres ou son format +225 est accepté.
- Session membre interne, rattachée à la fiche déjà présente dans Neon ; une nouvelle connexion remplace le rattachement précédent et retire l’accès de l’ancienne session.
- Après adhésion enregistrée, redirection automatique vers `/me` et message de bienvenue compact affichant l’identifiant ainsi que les deux téléphones enregistrés.
- Le PDF reste asynchrone et ne retarde pas la redirection.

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

## Connexion membre par identifiant et téléphone
- Migration `0011_connexion_membre_identifiant_telephone.sql` appliquée sur Neon production.
- Vérification en base sur `GAR-00003` : le téléphone WhatsApp et le téléphone secondaire sont tous deux reconnus par la règle de correspondance.
- RPC `lier_compte_adhesion` mise à jour : vérifie les deux numéros, refuse les comptes du bureau, applique une limite de tentatives et rattache la session membre à la fiche existante.
- API serveur `api/auth/member-login.js` : contrôle du couple identifiant/téléphone, réponses non révélatrices, limites par IP et par couple, normalisation du format ivoirien.
- Formulaire membre remplacé par deux champs : identifiant membre et téléphone. La connexion bureau reste séparée.
- Aucune connexion à Senndo AgriCapital, aucun SMS, aucun OTP et aucun mot de passe membre.

## Vérifications de build et de déploiement
- 16 tests Vitest réussis (2 fichiers).
- `tsc -b --pretty false` réussi sans erreur.
- Génération OG et build Vite réussis.
- Déploiement production READY : `dpl_BewUjGcLpAYSW8UUoSwaxVbHfcG2` (commit `8cb18a20737d8498df321c50ef012a4742b43b54`).
- Aucun runtime error relevé dans les 15 minutes de contrôle.

## Points restant à clôturer
- Recette manuelle dans un navigateur réel, dont l’OCR sur des documents réels et le parcours d’activation complet.
- La vérification SQL des deux numéros est confirmée. Le test de bout en bout sur un navigateur utilisateur reste à effectuer pour valider la création de session anonyme Neon et la redirection réelle.
- Retrait/archivage réversibles ajoutés et testés sur la branche isolée : retrait d’une personne couverte uniquement avant paiement et sans dossier décès ; archivage d’une demande en attente sans historique financier. Le tuteur ne peut pas être retiré seul. Les adhésions validées suivent le remplacement. Aucun effacement physique.
- L’audit CRUD/export et performance globale doit être achevé avant de déclarer la livraison complète.
