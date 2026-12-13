# Feuille de route — LE GARROT

## 1. Identité, logo et référencement
- [x] Logo officiel centralisé dans les ressources publiques.
- [x] Favicon et icône PWA rattachés au logo officiel.
- [x] Métadonnées Open Graph et Twitter renseignées.
- [x] Robots.txt corrigé pour autoriser les pages publiques.
- [x] Sitemap XML ajouté.
- [ ] Vérifier les aperçus réels après rafraîchissement du cache des réseaux sociaux.

## 2. Nettoyage technique et propriété du code
- [x] Récupérer les notes et la migration utile dans `IKOFFI_Dev/`.
- [x] Retirer les dépendances, plugins, mécanismes d'authentification et références d'outils tiers de l'arborescence active.
- [x] Remplacer les mentions de développement par IKOFFI_Dev — Inocent KOFFI.
- [x] Retirer le fichier d'environnement contenant une URL de plateforme intermédiaire et ajouter un modèle sans secret.
- [ ] Contrôler la recherche finale de références dans l'ensemble du dépôt et dans le bundle.

## 3. Formulaire d'adhésion
- [x] Formulaire par étapes : tuteur, personnes couvertes, ayant droit, récapitulatif.
- [x] Liste des indicatifs téléphoniques internationaux avec +225 par défaut.
- [x] Champs de pièces d'identité, recto/verso et passeport sur une seule page.
- [x] Numéro de pièce modifiable et lecture automatique progressive lorsque le navigateur la prend en charge.
- [x] Calcul automatique des droits d'adhésion et des mensualités de carence.
- [ ] Raccordement du dépôt de dossier, des fichiers privés et de la règle anti-doublon côté serveur.
- [ ] Circuit de correction, validation ou refus par le bureau et notification du demandeur.

## 4. Espaces et rôles
- [x] Écrans de préparation membre et bureau accessibles en mode interface.
- [x] Matrice fonctionnelle des rôles adhérent, bureau et administrateur.
- [ ] Appliquer les autorisations côté serveur et RLS.
- [ ] Connecter la file d'adhésions, le suivi des décisions et les données réelles.
- [ ] Tester les accès avec des comptes distincts sur mobile et ordinateur.

## 5. Notifications et fournisseurs
- [x] Centre de préparation des canaux et règles de routage.
- [x] Service worker et demande d'autorisation push.
- [x] Variables d'environnement documentées pour Senndo, Brevo, Resend et VAPID.
- [ ] Recevoir les clés, l'URL et l'identifiant de session WhatsApp appairée Senndo.
- [ ] Configurer l'envoi serveur, les webhooks et les modèles Brevo/Resend.
- [ ] Enregistrer les abonnements push et tester les notifications de bout en bout.

## 6. Base et paiements — étape distincte
- [ ] Confirmer la base Supabase cible et ses accès.
- [ ] Relire et appliquer les migrations validées.
- [ ] Vérifier les politiques RLS, les documents privés et les rôles.
- [ ] Vérifier Kkiapay en environnement de test puis en production.
- [ ] Tester les parcours adhésion, paiement, prêt, dossier décès et reconstitution.

## 7. Livraison
- [ ] Exécuter lint, tests et build.
- [ ] Vérifier les fichiers logo, favicon, manifeste, service worker, robots et sitemap.
- [ ] Effectuer un seul déploiement après fusion de tous les changements de la livraison.
