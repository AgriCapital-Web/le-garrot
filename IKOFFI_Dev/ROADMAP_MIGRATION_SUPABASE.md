# Feuille de route — Migration et finalisation LE GARROT sur Supabase

Date de reprise : 21 décembre 2026  
Branche unique : `main`  
Dépôt : `AgriCapital-Web/le-garrot`  
Projet Supabase cible : `kydlpwodbskftqtfjdld`  
Hébergement : Vercel, projet `le-garrot`

## Décision d’architecture

Supabase est désormais la source unique des données métier, de l’authentification et du stockage. Neon Auth, Neon Data API, Neon PostgreSQL et Neon Object Storage ne doivent plus être utilisés par le runtime. Les anciens journaux Neon sont conservés dans `ROADMAP_MIGRATION_NEON_ARCHIVE.md` uniquement pour l’historique.

- Frontend : `@supabase/supabase-js`, client centralisé `src/integrations/supabase/client.ts`.
- Base : Supabase PostgreSQL, RLS sur les tables métier.
- Authentification : Supabase Auth.
- Médias éditoriaux : bucket public `actualites`.
- Pièces, signatures et documents : bucket privé `documents-prives`.
- API : Vercel Functions connectées à Supabase Data API/RPC.
- Branche : `main` uniquement. Ne créer aucune branche de travail.

## Règles de sécurité et d’exécution

1. Ne jamais écrire directement dans `auth.users`, `auth.identities` ou les tables internes Supabase Auth.
2. Toute création d’identité doit passer par Supabase Auth SDK/API ; les rôles et profils sont ajoutés ensuite par RPC sécurisée.
3. Ne jamais mettre une clé service-role dans le navigateur ou dans le dépôt.
4. Les documents privés ne doivent jamais être exposés par URL publique.
5. Les membres ne saisissent jamais de mot de passe : identifiant membre + numéro de téléphone uniquement dans le parcours utilisateur.
6. Le Bureau se connecte uniquement par nom d’utilisateur + mot de passe ; aucun champ e-mail dans l’écran de connexion.
7. Le super administrateur initial est `garrotadmin`, lié à `innocentkoffi1@gmail.com`, mot de passe temporaire `Legarrot2026`, changement obligatoire au premier accès.
8. Ne déclarer aucune migration, recette ou publication réussie sans résultat vérifiable.
9. Tout changement de schéma doit être versionné dans `supabase/migrations/`.
10. Aucun déploiement ne doit viser un dépôt ou projet autre que LE GARROT.

## État réel au 21 décembre 2026

### Base Supabase

- Projet vérifié : `kydlpwodbskftqtfjdld`.
- Schéma métier créé à partir des migrations Drizzle 0000–0040 et des migrations complémentaires RBAC/Auth 0007–0018, adaptées à Supabase Auth.
- Les fonctions historiques qui écrivaient directement dans les tables Neon Auth ont été exclues ; les fonctions de création/activation ont été adaptées à l’API Supabase Auth.
- Fonctions complémentaires créées : résolution du nom d’utilisateur Bureau, vérification identifiant/téléphone membre, limitation des tentatives, initialisation du super administrateur, désinscription newsletter, RPC push et tâche de relance.
- Buckets créés : `actualites` (public) et `documents-prives` (privé).
- Politiques Storage : lecture publique des médias éditoriaux, dépôt média autorisé par permission, accès privé aux pièces, dépôt public restreint pour les pièces de demande et lecture limitée des photos publiques validées.
- Extension `pg_cron` activée ; tâche `garrot-daily-reminders` programmée chaque jour à 00:00 UTC.
- Les tables métier sont créées, mais la migration des données historiques et des fichiers existants doit encore être contrôlée par comptages et échantillons.

### Code déjà basculé

- Client frontend remplacé par Supabase ; dépendance Neon supprimée du manifeste.
- Authentification et RPC frontend basculées sur Supabase.
- Connexion membre et résolution du nom d’utilisateur Bureau basculées sur Supabase Data API/RPC.
- Stockage des documents, signatures et photos basculé sur Supabase Storage.
- Médias d’actualités, images d’articles, sitemap et partage social basculés sur Supabase.
- Génération PDF d’adhésion basculée sur les lectures Supabase.
- Push Garrot_Comm et désinscription newsletter basculés sur Supabase.
- Routes Neon Auth et cron Neon supprimées ; dépendances Vercel Blob et PostgreSQL supprimées du manifeste.
- Variables publiques Supabase ajoutées à Vercel. Les variables d’intégrations Neon gérées par Vercel doivent encore être supprimées/déconnectées dans le tableau de bord si l’API de gestion ne permet pas leur suppression.

### Super administrateur

- La RPC `bootstrap_super_admin()` est créée. Elle n’accorde le rôle que pour l’identité Auth connectée dont l’adresse est `innocentkoffi1@gmail.com`, si aucun super administrateur n’existe.
- La page temporaire `/bootstrap-admin.html` a été ajoutée pour créer l’identité via Supabase Auth puis attribuer le rôle par RPC.
- Le compte n’est pas encore déclaré créé tant que la page n’a pas été utilisée et que la ligne `user_roles` n’a pas été vérifiée.
- Après création : connexion avec `garrotadmin` + mot de passe temporaire ; changement obligatoire du mot de passe ; activation du profil ; vérification des permissions super administrateur.

## Travaux restants — ordre obligatoire

### 1. Stabiliser le build et les dépendances
- [ ] Vérifier `bun.lock` après retrait de `@neon/neon-js`, `postgres` et `@vercel/blob`.
- [ ] Exécuter lint, tests et build de production.
- [ ] Corriger chaque erreur TypeScript, import, route ou configuration révélée par CI.
- [ ] Vérifier les routes API et la configuration Vercel.

### 2. Finaliser les parcours Auth
- [ ] Déployer la version Supabase.
- [ ] Ouvrir `/bootstrap-admin.html`, créer le compte et confirmer l’adresse si Supabase l’exige.
- [ ] Vérifier dans Supabase Auth l’identité et dans `user_profiles`/`user_roles` le profil `garrotadmin`.
- [ ] Tester la connexion Bureau avec username + mot de passe.
- [ ] Vérifier le changement obligatoire du mot de passe à la première connexion et l’activation du profil.
- [ ] Tester un membre réel : identifiant membre + téléphone, sans champ ni mot de passe.

### 3. Migrer les données et les médias historiques
- [ ] Comparer les tables historiques et Supabase : adhésions, membres, documents, paiements, dossiers décès, prêts, relances, notifications, actualités, avis et rôles.
- [ ] Migrer toutes les lignes qui doivent être conservées, avec les clés et relations.
- [ ] Migrer les images et vidéos des actualités vers `actualites`, puis remplacer les URL historiques par les URL Supabase.
- [ ] Migrer les documents privés vers `documents-prives`, vérifier les droits et les clés d’objet.
- [ ] Comparer les totaux source/cible et vérifier des échantillons de chaque catégorie.
- [ ] Ne supprimer aucune ancienne base ou aucun ancien stockage avant validation des comptages, des fichiers et des sauvegardes.

### 4. Finaliser les intégrations métier
- [ ] Kkiapay : confirmer les secrets serveur, vérifier le paiement côté serveur et enregistrer chaque transaction une seule fois.
- [ ] Notifications : vérifier Senndo, Resend/Brevo et VAPID ; ne pas annoncer un envoi tant qu’un test réel n’a pas réussi.
- [ ] Actualités : tester création, modification, publication, couverture, diaporama et suppression des médias.
- [ ] PDF : générer une fiche d’adhésion validée avec pièces stockées dans Supabase.
- [ ] Garrot_Comm : tester abonnements push, notifications et expiration d’abonnements.
- [ ] Tâche pg_cron : vérifier le journal d’exécution et l’absence de relances dupliquées.

### 5. Déploiement et clôture
- [ ] Vérifier le SHA final de `main`.
- [ ] Déployer sur le projet Vercel `le-garrot` uniquement.
- [ ] Vérifier le statut READY et les alias de production.
- [ ] Tester les parcours publics et authentifiés en production.
- [ ] Déconnecter les intégrations Neon et supprimer leurs variables Vercel restantes après migration complète.
- [ ] Supprimer les anciennes ressources Neon seulement après validation finale des données et des médias.
- [ ] Supprimer la page temporaire `public/bootstrap-admin.html` après création et vérification du super administrateur.

## Journal d’exécution

### 21 décembre 2026 — bascule Supabase engagée

- Projet Supabase vérifié : `kydlpwodbskftqtfjdld`.
- Migrations SQL appliquées au projet Supabase ; adaptations nécessaires documentées ci-dessus.
- Stockage et politiques RLS créés.
- Code applicatif et API mis à jour sur `main`.
- Déploiement et tests de production non encore confirmés.
- Compte super administrateur non encore confirmé : la page d’initialisation attend son utilisation.


### 30 décembre 2026 — retrait de Progressier de la PWA

- Cause confirmée dans le dépôt : le script tiers était chargé depuis `index.html` et le service worker externe était importé depuis `public/sw.js`.
- Les deux références d’exécution ont été supprimées ; le service worker natif LE GARROT conserve l’app shell, le mode hors ligne et les notifications push.
- Cache PWA renouvelé de `le-garrot-app-v15` à `le-garrot-app-v16` pour forcer le remplacement du worker et des ressources mises en cache.
- CI et déploiement à confirmer après le commit.


### 30 décembre 2026 — optimisation mobile de Garrot_Comm

- L’en-tête de Garrot_Comm est simplifié : retrait de « Espace sécurisé », sonnerie et alertes sous forme d’icônes sur mobile, et bouton Programmer sur la même ligne.
- La hauteur de la vue est recalculée pour laisser visible la navigation mobile fixe et préserver la zone de rédaction.
- Les panneaux de discussion, de recherche et de rédaction sont compactés afin d’augmenter la surface réellement disponible pour les messages.
- Activation audio préparée au premier geste et notifications initialisées automatiquement lorsque l’autorisation du navigateur le permet. Les navigateurs imposent une interaction utilisateur pour débloquer le son et demander l’autorisation push ; aucune activation silencieuse au chargement ne peut contourner cette règle.
- Cache applicatif porté à `le-garrot-app-v17`.


### 30 décembre 2026 — Garrot_Comm : appels et réunions unifiés

- Réorganisation de l’espace mobile pour donner la priorité à l’historique des messages et à la zone de rédaction ; suppression du bandeau de sécurité redondant.
- Barre de commandes compacte : sonnerie, alertes et programmation sur une ligne ; commandes de notification réduites à des icônes sur mobile.
- Activation des alertes et du contexte audio dès le premier geste utilisateur, dans les limites des autorisations natives du navigateur.
- Réunions modifiables et supprimables par leur organisateur ; suppression protégée par RLS.
- Liens courts uniques `/c/{room_code}` et ouverture directe de la salle après authentification Bureau.
- Appels audio/vidéo réunis dans le même espace ; caméra activable pendant un appel audio ; commandes mobiles visibles ; retrait de participant limité à l’organisateur.
- Ajout de serveurs STUN pour la négociation WebRTC ; un relais TURN reste nécessaire pour garantir les connexions derrière tous les pare-feu et NAT restrictifs.
- Migration Supabase : code court, droits de suppression et RPC sécurisée de retrait de participant.
