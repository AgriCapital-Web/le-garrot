# LE GARROT — État des travaux

## Socle Neon
- [x] Neon Auth, Neon Data API et Neon Object Storage configurés.
- [x] Fonction serveur garrotapi déployée.
- [x] Demandes d’adhésion publiques enregistrées dans Neon.
- [x] Pièces d’adhésion téléversées dans le stockage privé.
- [x] RLS et fonctions de contrôle du Bureau en place.
- [x] Rattachement sécurisé d’un compte adhérent à une demande existante.

## Parcours et documents
- [x] Formulaire d’adhésion multi-étapes.
- [x] Génération du récépissé PDF après enregistrement.
- [x] Modèle de fiche officielle avec logo, signature et cachet.
- [x] Ressources de signature et de cachet conservées dans public/.
- [ ] Relier le bouton de validation du Bureau à la génération, au téléversement et à l’archivage de la fiche officielle : l’API SQL de validation existe, mais le parcours d’interface doit encore être finalisé.

## Gestion et notifications
- [x] Notifications internes enregistrées dans Neon.
- [x] Déclencheurs SQL pour les validations d’adhésion et les appels de reconstitution.
- [x] Préparation des relances quotidiennes.
- [ ] Vérifier en conditions réelles les droits de lecture et de mise à jour des notifications pour chaque rôle.
- [ ] Finaliser l’envoi externe SMS/WhatsApp avec les identifiants Senndo du compte.
- [ ] Activer et tester les notifications push avec les clés VAPID.

## Paiement et accès
- [x] Intégration serveur Kkiapay préparée.
- [ ] Ajouter les trois secrets Kkiapay dans la fonction Neon et tester une transaction de bout en bout.
- [ ] Finaliser l’accès du Super Administrateur via le parcours officiel de réinitialisation du mot de passe.
- [ ] Tester la connexion réelle d’un adhérent et le téléchargement d’un document privé.

## Livraison
- [x] Dépendances et lockfile Bun synchronisés.
- [x] Lint, tests unitaires et build exécutés sur la dernière version de travail.
- [ ] Commit de la finalisation et déploiement Vercel de production.
- [ ] Contrôle fonctionnel sur le domaine https://legarrot.ci.

