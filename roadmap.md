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
- [x] Le Bureau valide ou refuse une demande ; la fiche PDF officielle est générée, signée, cachetée, téléversée et archivée dans Neon.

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
- [x] Dépendances Neon et compilation vérifiées ; l’installation Vercel utilise bun install --no-save.
- [x] Lint, tests unitaires et build exécutés sur la dernière version de travail.
- [ ] Fusionner la finalisation sur main et lancer le déploiement Vercel de production.
- [ ] Contrôle fonctionnel sur l’origine HTTPS active du déploiement (URL Vercel ou domaine personnalisé).



## Règle permanente — hébergement sans domaine imposé

- [x] Aucune adresse de production n'est une constante de l'application.
- [x] Les URL de retour sont construites depuis window.location.origin ou l'origine de la requête validée.
- [x] Les API appliquent une politique same-origin dynamique, indépendante du nom d'hôte.
- [ ] Dans Supabase Auth, autoriser le callback multi-hôte limité au chemin `https://**/bootstrap-admin.html` ; ne pas utiliser de joker global sur tous les chemins.
- [ ] Vérifier que le modèle d’e-mail utilise `{{ .ConfirmationURL }}` ou `{{ .RedirectTo }}` et que le callback conserve l’origine de l’hôte courant après chaque changement d’alias.
