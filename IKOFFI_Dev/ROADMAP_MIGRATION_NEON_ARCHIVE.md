> ARCHIVE HISTORIQUE — cette feuille de route décrit l’ancienne architecture Neon. Elle est conservée uniquement pour la traçabilité. La cible actuelle est Supabase ; suivre `IKOFFI_Dev/ROADMAP_MIGRATION_SUPABASE.md`.

# Feuille de route — Migration et finalisation de LE GARROT

> Document de référence obligatoire pour tout développeur ou agent IA intervenant sur ce dépôt.
> Dernière mise à jour : 14 décembre 2026.
> Dépôt : https://github.com/AgriCapital-Web/le-garrot
> Production : déploiement Vercel ; aucun domaine public canonique requis

## 1. Mission et résultat attendu

Finaliser LE GARROT, application de la Mutuelle d’Assistance LE GARROT, et la rendre réellement exploitable en production. La cible est une application complète, sécurisée, sans données fictives ni fonctionnalités simulées, avec Neon comme plateforme de données et d’authentification, Vercel pour l’hébergement et Kkiapay pour les paiements.

Ce document est la feuille de route durable du dépôt. Toute IA qui reprend le travail doit le lire en entier, lire également `AGENTS.md`, inspecter l’état réel du code et des services, puis mettre à jour les cases de suivi et le journal d’exécution. Ne jamais considérer une tâche comme terminée sur la seule base d’une modification de code : exiger une preuve et un test.

## 2. Règles impératives de travail

- Branche unique : `main`. Ne créer aucune branche, aucun fork de travail ni pull request.
- Regrouper la livraison dans un seul commit final par cycle de livraison.
- Ne pas pousser de commit vide ou purement cosmétique pour donner l’impression d’avancer.
- Ne pas déployer une version incomplète.
- Ne pas déclarer un test, une migration, un paiement ou un déploiement réussi sans l’avoir exécuté et vérifié.
- Ne jamais enregistrer de mot de passe en clair, contourner Neon Auth ou exposer une clé secrète.
- Ne jamais remplacer un vrai fonctionnement par un faux succès, une donnée codée en dur ou une simple dissimulation d’avertissement.
- Conserver les règles métier décrites dans `AGENTS.md` et dans `src/lib/mutuelle.ts`.
- Toute évolution du schéma doit être livrée sous forme de migration SQL versionnée, relisible et reproductible.
- Ne pas supprimer ni écraser des données existantes. Faire un état des lieux et une sauvegarde avant toute opération destructive.
- Mettre à jour ce document au fur et à mesure : statut, preuve, date et éventuels blocages.

## 3. Cible technique

| Domaine | Cible |
|---|---|
| Dépôt | GitHub `AgriCapital-Web/le-garrot` |
| Branche | `main` uniquement |
| Frontend | Conserver le framework et l’organisation actuels après audit |
| Authentification | Neon Auth |
| Base relationnelle | Neon PostgreSQL |
| API de données | SDK/API Neon officiellement maintenus |
| Fichiers sensibles | Stockage privé avec autorisation et liens temporaires |
| Backend métier | Fonctions serveur Vercel ou service serveur compatible |
| Paiements | Kkiapay, confirmation serveur obligatoire |
| Hébergement | Vercel |
| Domaine | Aucun domaine canonique ; origine HTTPS de la requête courante |

Ne pas utiliser de package Neon déprécié. Vérifier la documentation officielle et les versions actuelles avant d’ajouter ou de remplacer une dépendance. Le SDK Neon ne doit pas être supposé compatible avec toutes les fonctions Supabase : vérifier séparément Auth, Data API, Storage, RPC et fonctions serveur.

## 4. État technique connu au démarrage de cette feuille de route

Cet état est issu de l’inspection précédente du dépôt et de la configuration Neon. Il doit être revérifié par l’agent qui reprend le travail.

### Éléments déjà repérés

- Le dépôt contient encore une intégration Supabase dans le frontend.
- `src/integrations/supabase/client.ts` construit le client Supabase et expose un indicateur de configuration.
- `src/lib/auth.tsx` utilise Supabase Auth et les rôles Supabase. Une branche permettait de laisser passer les routes protégées lorsque le backend n’était pas configuré : ce comportement doit impérativement être supprimé.
- `src/lib/store.ts` dépend de Supabase pour les tables métier, les RPC et le stockage.
- `src/lib/kkiapay.ts` appelle une fonction Edge Supabase de vérification Kkiapay.
- `src/lib/notifications.ts` et `src/lib/pushNotifications.ts` contiennent des intégrations ou mécanismes à vérifier côté serveur.
- Les pages `Connexion.tsx`, `Adhesion.tsx`, `Espace.tsx` et `Gestion.tsx` contiennent des parcours à migrer et/ou des états de mode interface.
- Des fonctions Supabase existent sous `supabase/functions/`, notamment `kkiapay-verify` et `relances-quotidiennes`.
- `.env.example` expose encore des variables Supabase.
- Une migration SQL existante sous `supabase/migrations/` dépend de `auth.uid()` et de fonctions de sécurité Supabase.
- L’image Open Graph existante n’était pas au format paysage recommandé pour les aperçus sociaux.
- Les règles métier sont documentées dans `AGENTS.md` et `src/lib/mutuelle.ts`.

### Configuration Neon déjà repérée

- Projet Neon : `withered-snow-46455003`
- Branche : `br-empty-morning-beb417e5`
- Base : `garrot`
- Neon Auth est activé.
- Des variables de production Neon sont déjà configurées dans Vercel, notamment `VITE_NEON_AUTH_URL`, `VITE_NEON_DATA_API_URL` et `DATABASE_URL`. Ne jamais afficher leurs valeurs sensibles dans les journaux ou dans le dépôt.
- Les tables métier suivantes existent dans le schéma public : `adhesions`, `dossiers`, `membres`, `paiements`, `prets`, `reconstitutions`, `relances`, `user_roles`.
- Les politiques RLS observées dépendent encore de fonctions et d’identifiants de style Supabase, notamment `auth.uid()` et `est_bureau()`. Elles ne sont pas considérées comme migrées tant que leur fonctionnement avec les jetons Neon Auth n’a pas été démontré par des tests.
- Un compte Super Administrateur existe dans Neon Auth et une entrée de rôle applicatif a été repérée. L’authentification effective et le mot de passe ne sont pas réputés opérationnels tant qu’une procédure officielle de définition/réinitialisation et un test de connexion n’ont pas abouti.

### État de livraison connu

Au moment de la création de cette feuille de route, aucune migration complète Supabase vers Neon, aucun commit de migration et aucun déploiement de cette migration n’ont été validés. Ne pas reprendre les affirmations d’un ancien échange comme preuve d’exécution : vérifier le dépôt, Neon et Vercel en direct.

## Règle complémentaire — indépendance du domaine (17 décembre 2026)

Aucun nom de domaine public ne constitue une dépendance de l’application. Les noms de domaine personnalisés ou Vercel sont des alias d’hébergement facultatifs, administrés hors du code applicatif. Ne pas en choisir un comme URL canonique obligatoire dans les composants, variables de configuration, redirections, manifestes ou fonctions métier.

**Architecture mise en place dans le dépôt, à valider en déploiement :** le navigateur utilise désormais le relais same-origin `/api/neon-auth`, qui valide l’origine courante avant de relayer vers Neon Auth Managed. L’endpoint Neon reste une dépendance de service côté serveur, mais le domaine public de l’application n’est plus envoyé à Neon comme origine de connexion. Les origines de confiance historiques peuvent rester configurées côté Managed Auth ; elles ne doivent plus conditionner le parcours de connexion via le relais. Les flux de redirection externe (OAuth, liens e-mail avec callback) restent à tester séparément et ne doivent jamais accepter une URL externe libre. Ne jamais utiliser un joker global ni désactiver CSRF / Origin checks. Préserver les comptes, identifiants, sessions et données existants.

## 5. Feuille de route d’exécution

Les étapes doivent être réalisées dans l’ordre. Une étape ne passe à « terminée » que lorsque les critères de sortie sont satisfaits et les preuves consignées dans le journal.

### Phase 0 — Reprise et état des lieux

- [ ] Lire intégralement `AGENTS.md` et ce document.
- [ ] Vérifier le SHA courant de `main`, les fichiers modifiés et les derniers commits.
- [ ] Examiner le dépôt complet : package manager, scripts, dépendances, routes, composants, fonctions, tests, migrations et ressources publiques.
- [ ] Vérifier le projet Neon, la branche, la base, les tables, les fonctions, les politiques, les extensions et les données existantes.
- [ ] Vérifier le projet Vercel, le domaine, les variables par environnement et les derniers déploiements.
- [ ] Dresser la matrice exhaustive des appels Supabase encore présents (recherche globale dans le code et les dépendances).
- [ ] Identifier les secrets ou accès manquants sans les copier dans le dépôt.
- [ ] Produire un état initial des données et une stratégie de sauvegarde/restauration.

**Sortie obligatoire :** inventaire technique exact, liste des dépendances à migrer, sauvegarde vérifiée et liste des prérequis bloquants.

### Phase 1 — Architecture Neon et authentification

- [ ] Confirmer la version et l’usage officiel du SDK Neon actuellement maintenu.
- [ ] Remplacer le client Supabase par un client Neon centralisé et typé.
- [ ] Migrer l’inscription, la connexion, la déconnexion, les sessions et le renouvellement des jetons.
- [ ] Migrer la réinitialisation et le changement de mot de passe.
- [ ] Implémenter les protections de routes sans aucun contournement lorsque le backend est indisponible.
- [ ] Vérifier le rôle côté serveur à chaque opération sensible.
- [ ] Définir un mécanisme fiable de correspondance entre l’identité Neon Auth et `public.user_roles`.
- [ ] Faire transiter le SDK Neon Auth par le relais same-origin `/api/neon-auth`. Le relais valide l’origine HTTPS de chaque requête contre l’hôte réellement servi, refuse les requêtes cross-site et transmet ensuite la requête à l’endpoint Managed Better Auth. Les cookies sont renvoyés sur l’hôte courant, sans attribut Domain fixe. Aucun domaine public ne doit être ajouté manuellement pour permettre la connexion.
- [ ] Les URL de redirection OAuth / e-mail doivent être construites à partir de l’origine validée de la requête, avec une liste de chemins autorisés et sans redirection externe libre.
- [ ] Finaliser le compte Super Administrateur avec un flux officiel Neon Auth ; ne jamais écrire directement un hash dans les tables internes d’authentification.
- [ ] Tester les comptes inconnus, sessions expirées, rôles absents, accès refusés et changement obligatoire de mot de passe.

**Sortie obligatoire :** authentification réelle fonctionnelle, contrôle des rôles vérifié côté serveur et aucune route protégée accessible sans session valide.

### Phase 2 — Schéma, données, API et sécurité

- [ ] Cartographier chaque table, colonne, relation, contrainte, index, trigger, vue, fonction SQL et RPC existants.
- [ ] Définir les migrations PostgreSQL versionnées et reproductibles.
- [ ] Adapter les fonctions métier qui dépendent de `auth.uid()` et des fonctions Supabase.
- [ ] Mettre en place les politiques RLS compatibles avec l’identité réellement fournie par Neon Auth.
- [ ] Vérifier que les identifiants transmis au moteur SQL ne peuvent pas être falsifiés par le navigateur.
- [ ] Définir les autorisations adhérent, bureau, administrateur et super administrateur.
- [ ] Implémenter les opérations atomiques et les contrôles anti-doublons.
- [ ] Préserver les données existantes et documenter les transformations.
- [ ] Tester les accès croisés entre deux adhérents et les opérations interdites.

**Tables métier minimales :** `adhesions`, `membres`, `paiements`, `dossiers`, `prets`, `reconstitutions`, `relances`, `user_roles`.

**Sortie obligatoire :** migrations appliquées sur la cible confirmée, données vérifiées, tests RLS positifs et négatifs réussis.

### Phase 3 — Stockage privé et documents

- [ ] Choisir et documenter le stockage cible compatible avec l’architecture Neon/Vercel.
- [ ] Créer les espaces privés nécessaires.
- [ ] Migrer l’envoi, la lecture, le téléchargement et la suppression autorisée des fichiers.
- [ ] Appliquer des contrôles de type, taille, extension et contenu.
- [ ] Utiliser des liens temporaires ou un proxy serveur autorisé pour les fichiers privés.
- [ ] Relier chaque document à son adhérent et à son dossier.
- [ ] Prévoir les erreurs, reprises d’envoi et suppressions contrôlées.
- [ ] Vérifier qu’un adhérent ne peut jamais consulter les pièces d’un autre.

**Sortie obligatoire :** dépôt et consultation réels des documents, confidentialité vérifiée.

### Phase 4 — Adhésion publique et espace adhérent

- [ ] Finaliser le formulaire public sans compte préalable.
- [ ] Enregistrer le tuteur, les personnes couvertes, les coordonnées et les pièces justificatives.
- [ ] Gérer les indicatifs internationaux avec +225 par défaut.
- [ ] Gérer les pièces recto/verso et le passeport sur une seule page d’identité.
- [ ] Permettre la photo et les documents du tuteur.
- [ ] Calculer automatiquement les frais selon les règles métier de `src/lib/mutuelle.ts`.
- [ ] Enregistrer le dossier et son état dans Neon.
- [ ] Construire l’espace adhérent à partir des seules données du compte connecté.
- [ ] Afficher les paiements, historiques, documents, membres, prêts et reconstitutions selon les droits réels.
- [ ] Ajouter les états vides, chargements, erreurs et confirmations utiles.

**Sortie obligatoire :** un dossier réel peut être créé, retrouvé et consulté par son titulaire ; aucun formulaire ne prétend enregistrer sans persistance réelle.

### Phase 5 — Bureau et administration

- [ ] Finaliser la gestion des adhésions et des pièces.
- [ ] Finaliser la gestion des membres et des remplacements.
- [ ] Finaliser les dossiers décès et leur traitement.
- [ ] Finaliser les paiements et historiques.
- [ ] Finaliser les prêts et les décisions associées sans inventer de règle d’éligibilité.
- [ ] Finaliser les appels de reconstitution et leur visibilité individuelle.
- [ ] Finaliser les relances.
- [ ] Finaliser la gestion des comptes et des rôles.
- [ ] Protéger chaque opération par une autorisation serveur.
- [ ] Journaliser les opérations administratives importantes.

**Sortie obligatoire :** un agent du bureau peut traiter les opérations permises et un adhérent ne peut pas accéder aux fonctions de gestion.

### Phase 6 — Kkiapay et paiements

- [ ] Déplacer toute logique sensible dans une fonction serveur.
- [ ] Initialiser les transactions avec une référence unique.
- [ ] Vérifier le statut auprès de Kkiapay côté serveur.
- [ ] Contrôler référence, montant, devise, bénéficiaire et cohérence avec le dossier.
- [ ] Rendre le traitement idempotent pour empêcher les doubles paiements.
- [ ] Enregistrer uniquement les transactions confirmées.
- [ ] Gérer les paiements refusés, annulés, expirés et les erreurs réseau.
- [ ] Ne jamais faire confiance au seul retour du navigateur.
- [ ] Tester avec les environnements et identifiants officiels appropriés avant production.

**Sortie obligatoire :** un paiement réel confirmé par Kkiapay apparaît une seule fois dans Neon ; aucun faux solde n’est possible.

### Phase 7 — Notifications et tâches planifiées

- [ ] Finaliser le centre de notifications in-app.
- [ ] Finaliser les notifications push avec consentement explicite.
- [ ] Migrer la tâche de relances quotidiennes vers un mécanisme serveur planifié.
- [ ] Garder les secrets des fournisseurs exclusivement côté serveur.
- [ ] Appliquer la règle métier : +225 = SMS ; numéro international = WhatsApp ; jamais les deux pour le même événement.
- [ ] Configurer et tester les fournisseurs réellement retenus (Senndo, Brevo ou Resend selon les accès disponibles).
- [ ] Enregistrer le statut d’envoi et les erreurs.
- [ ] Ne jamais annoncer une notification envoyée sans confirmation du fournisseur.

**Sortie obligatoire :** tâches planifiées et notifications testées de bout en bout, ou fonctionnalité explicitement bloquée par l’absence d’accès fournisseur et non présentée comme opérationnelle.

### Phase 8 — Suppression des états de simulation et finition UI

- [ ] Supprimer les branches d’interface de démonstration qui remplacent les vraies données.
- [ ] Supprimer les messages de raccordement et de simulation dans toutes les pages.
- [ ] Ne pas masquer ces messages sans implémenter la fonctionnalité correspondante.
- [ ] Supprimer les données fictives et les valeurs codées en dur des vues métier.
- [ ] Vérifier chaque bouton, formulaire, menu, tableau et action.
- [ ] Uniformiser les états chargement, vide, erreur, succès et accès refusé.
- [ ] Vérifier l’affichage mobile, tablette et ordinateur.
- [ ] Vérifier l’accessibilité de base, les libellés et la navigation clavier.

**Sortie obligatoire :** aucune mention de simulation ou de fonctionnalité à raccorder ; aucune action visible sans effet réel.

### Phase 9 — Identité visuelle, SEO, WhatsApp et PWA

- [ ] Conserver exclusivement le logo officiel LE GARROT.
- [ ] Vérifier le favicon, les icônes et le manifeste PWA.
- [ ] Créer une image Open Graph paysage de 1200 × 630 px à partir des éléments officiels.
- [ ] Corriger les métadonnées Open Graph et Twitter Card.
- [ ] Vérifier l’URL canonique, les titres et descriptions.
- [ ] Vérifier que les images sociales sont accessibles publiquement en HTTPS.
- [ ] Tester le lien partagé dans WhatsApp et l’aperçu effectivement généré.
- [ ] Finaliser l’installation PWA et la stratégie de mise à jour du cache.
- [ ] Éviter les versions obsolètes après déploiement.

**Sortie obligatoire :** aperçu social cohérent et PWA installable, avec ressources accessibles en production.

### Phase 10 — Tests, sécurité et recette

- [ ] Lint.
- [ ] Vérification TypeScript.
- [ ] Tests unitaires des règles métier.
- [ ] Tests d’intégration Auth et base de données.
- [ ] Tests des migrations.
- [ ] Tests des politiques d’accès et des accès croisés.
- [ ] Tests du formulaire d’adhésion et des documents.
- [ ] Tests des parcours adhérent, bureau et administrateur.
- [ ] Tests Kkiapay, y compris doublons et échecs.
- [ ] Tests des notifications.
- [ ] Tests responsive et PWA.
- [ ] Build de production.
- [ ] Vérification des ressources publiques, liens et métadonnées.
- [ ] Vérification des logs et absence de secrets exposés.

**Sortie obligatoire :** rapport de tests avec commandes exécutées, résultats, anomalies corrigées et limites restantes.

### Phase 11 — Livraison et déploiement

- [ ] Vérifier que tous les changements sont sur `main`.
- [ ] Vérifier qu’aucun changement non voulu n’est présent.
- [ ] Créer un seul commit final cohérent.
- [ ] Déployer sur Vercel en production après validation complète.
- [ ] Attendre le statut final du déploiement.
- [ ] Vérifier l’origine HTTPS active du déploiement en conditions réelles.
- [ ] Tester la connexion, les accès, l’adhésion et les principaux parcours.
- [ ] Vérifier l’aperçu WhatsApp.
- [ ] Consigner le SHA du commit, l’URL du déploiement et les preuves de recette.

**Sortie obligatoire :** version de production vérifiée et compte rendu de livraison exact.

## 6. Matrice des rôles à respecter

| Fonction | Adhérent | Bureau | Administrateur / Super administrateur |
|---|---:|---:|---:|
| Consulter son propre dossier | Oui | Selon mission | Oui |
| Consulter les dossiers de tous les adhérents | Non | Oui, selon autorisation | Oui |
| Modifier ses informations autorisées | Oui | Oui | Oui |
| Traiter une adhésion | Non | Oui | Oui |
| Gérer les pièces et dossiers décès | Non | Oui | Oui |
| Enregistrer/traiter les opérations de gestion | Non | Oui, selon autorisation | Oui |
| Gérer les comptes et rôles | Non | Non | Oui |
| Modifier les paramètres sensibles | Non | Non | Oui |

Toute permission doit être appliquée côté serveur et dans la base. Cette matrice ne remplace pas les règles métier détaillées ; elle les résume.

## 7. Critères de non-conformité

La livraison est refusée si l’un des cas suivants subsiste :

- Le frontend ou le backend utilise encore Supabase pour une fonction métier.
- Une route protégée est accessible sans authentification valide.
- Un adhérent peut lire les données ou documents d’un autre.
- Une opération sensible repose uniquement sur un contrôle frontend.
- Un paiement est confirmé sans vérification serveur Kkiapay.
- Une donnée fictive est présentée comme réelle.
- Un bouton ou formulaire ne réalise pas l’action annoncée.
- Un texte de simulation est simplement masqué alors que la fonctionnalité n’existe pas.
- Un secret ou mot de passe est présent dans le dépôt ou les bundles frontend.
- Un déploiement est déclaré réussi sans vérification de son statut et du site public.
- Une migration a été appliquée sans sauvegarde ni vérification des données.

## 8. Variables et secrets

Les noms de variables doivent être documentés dans `.env.example`, sans aucune valeur secrète. Vérifier notamment les variables Neon, Kkiapay, notifications et tâches planifiées.

Les secrets doivent être configurés dans les environnements Vercel appropriés. Ne jamais :
- committer un fichier `.env` réel ;
- imprimer les valeurs des secrets dans les logs ;
- envoyer des secrets dans les messages de commit ;
- exposer `DATABASE_URL` ou les clés privées dans le navigateur.

## 9. Journal d’exécution

Chaque agent qui travaille sur ce projet doit ajouter une entrée datée à ce journal. Indiquer les fichiers touchés, migrations appliquées, commandes réellement exécutées, résultats et liens de preuve. Ne jamais cocher une case sans preuve.

### État initial — 14 décembre 2026

- [x] Feuille de route créée dans le dépôt.
- [ ] Audit actualisé après cette feuille de route.
- [ ] Migration Auth Neon.
- [ ] Migration accès aux données et sécurité RLS.
- [ ] Migration stockage privé.
- [ ] Migration des fonctions serveur.
- [ ] Adhésion et espace adhérent opérationnels.
- [ ] Bureau et administration opérationnels.
- [ ] Kkiapay opérationnel et vérifié.
- [ ] Notifications opérationnelles.
- [ ] Suppression complète des modes simulation.
- [ ] Identité visuelle, WhatsApp et PWA validés.
- [ ] Tests complets et build validé.
- [ ] Commit final unique sur main.
- [ ] Déploiement et recette de production.

**Preuve de création du document :** à compléter après commit Git.

### Modèle d’entrée pour les prochains agents

```text
Date :
Agent / intervenant :
Phase :
Travaux réalisés :
Fichiers modifiés :
Migrations SQL :
Commandes et tests exécutés :
Résultats observés :
Commit / SHA :
Déploiement / URL :
Blocages :
Prochaine action :
```

## 10. Consigne de reprise pour toute autre IA

Commence par lire `AGENTS.md`, puis `IKOFFI_Dev/ROADMAP_MIGRATION_NEON.md` en entier. Inspecte ensuite le code et les services connectés : l’état du dépôt et des environnements prime sur les déclarations précédentes.

Ne demande pas à l’utilisateur de répéter les informations déjà consignées. Ne te limite pas à produire un audit ou un plan : exécute les phases, dans l’ordre, directement sur `main`, avec preuves et tests. Si un accès manque, demande uniquement l’élément précis qui bloque. Ne contourne jamais la sécurité. Mets à jour cette feuille de route à chaque étape et livre uniquement lorsque les critères de réception sont satisfaits.

## 12. Exécution réelle — 14 décembre 2026

### Réalisé et vérifié
- Neon Auth et Neon Data API sont raccordés au code via le SDK officiel @neon/neon-js et son adaptateur compatible avec l’API Supabase. Le service Supabase lui-même n’est plus utilisé par le frontend.
- Le contournement d’authentification en l’absence de backend a été supprimé. Les anciens bandeaux de mode interface ont été retirés des layouts et les espaces Espace/Gestion utilisent les requêtes Neon.
- Neon Object Storage : buckets privés pieces-deces et pieces-adhesion disponibles. La fonction Neon garrotapi est déployée sur la branche de production. Le test de santé confirme le stockage disponible. Un téléversement réel de test dans pieces-adhesion a retourné HTTP 200 ; l’objet de test a ensuite été supprimé.
- Le formulaire public d’adhésion appelle la RPC sécurisée public.creer_adhesion_publique, avec enregistrement des informations, membres et métadonnées des pièces. Le schéma autorise user_id nul pour les demandes publiques. Les rôles anonymous et authenticated ont uniquement le droit d’exécuter cette fonction ; les tables ne sont pas ouvertes en écriture publique.
- La RPC a été testée avec un dossier d’essai valide, puis le dossier et son membre ont été supprimés. Les compteurs de dossiers, membres et documents sont revenus à zéro.
- Le service de stockage génère des URL S3 signées de courte durée. Les accès privés aux dossiers passent par la Data API avec le jeton Neon Auth et ses politiques RLS.
- l’alias personnalisé actif est maintenant rattaché au projet Vercel ; les éventuels sous-domaines personnalisés redirige vers le domaine principal en 308.
- Le paramètre Vercel d’installation est bun install --no-save, car le lockfile du dépôt n’a pas encore été régénéré. Il faudra le régénérer avec Bun avant de rétablir une installation figée.
- Vérifications locales : lint sans erreur (8 avertissements Fast Refresh préexistants), 15 tests réussis, build Vite réussi.

### Points encore bloquants avant livraison de production
- Kkiapay : les variables serveur KKIAPAY_PUBLIC_KEY, KKIAPAY_PRIVATE_KEY et KKIAPAY_SECRET ne sont pas disponibles. La fonction indique donc payments:false et la vérification /kkiapay/verify renvoie volontairement 503. Ne jamais simuler un paiement.
- Notifications SMS/WhatsApp : les clés des fournisseurs (Senndo/Brevo/Resend selon le choix) ne sont pas disponibles. Les envois réels et les relances planifiées restent à terminer.
- Le compte Super Administrateur possède une entrée credential dans Neon Auth, mais la connexion réelle n’a pas été testée. Ne pas tenter de lire ou modifier directement le hash du mot de passe ; utiliser le flux officiel de réinitialisation.
- Le test d’accès privé au stockage avec une session utilisateur authentifiée reste à effectuer.
- Le code applicatif modifié dans l’environnement de travail doit être commité sur main en un seul commit, puis déployé seulement après réception des clés Kkiapay et vérification des parcours restants.

### Environnement de travail temporaire
Les modifications applicatives sont préparées dans le sandbox Vercel persistant agricapital-crm-audit, dépôt de travail /tmp/garrot-work/repo. Ne pas considérer ces fichiers comme livrés tant que le commit GitHub n’a pas été vérifié.


## 13. Exécution — séparation des espaces et PWA (14 décembre 2026)

### Changements livrés sur main
- Création d’un parcours de connexion Membre distinct (e-mail + mot de passe) et d’un parcours Bureau distinct (nom d’utilisateur + mot de passe). La résolution du nom d’utilisateur réutilise le point d’accès serveur existant ; aucun mot de passe n’est exposé ni stocké en clair.
- Protection distincte des routes membre et bureau, avec redirection vers l’espace correspondant au rôle.
- Création d’un shell applicatif indépendant de la vitrine : navigation dédiée, retour à la vitrine, déconnexion, navigation mobile et absence de pied de page public dans les pages connectées.
- Correction du chargement des données : lecture des adhésions limitée à user_id pour le membre ; chargement des tables liées seulement pour les adhésions autorisées ; aucune requête de relances bureau depuis l’espace membre ; état vide explicite si le compte ne possède pas encore d’adhésion liée.
- Manifeste PWA unique LE GARROT, point d’entrée /connexion, icônes dédiées, service worker avec cache de l’app shell et maintien des notifications push. L’action d’installation est présentée dans les deux espaces lorsqu’elle est proposée par le navigateur.
- Les pages de changement de mot de passe et d’adhésion conservent le shell applicatif lorsqu’une session est active.

### Preuves
- Commit 9a009b7fa809539ed4ebbd9f4386ed192bfe1bc0 — séparation des espaces, filtrage des données et PWA.
- Commit 02082f7dffe1d2820f8485a1b85433886c497aec — correction des routes membres et des conteneurs restants.
- Vercel production : déploiement dpl_92F6ZFjcDcdzaE4N4yAKy6toSzLc, état READY ; les alias sont gérés hors du dépôt et peuvent évoluer indépendamment.
- Build Vite exécuté par Vercel : réussi ; 2 383 modules transformés ; aucune erreur bloquante de build.
- Logs Vercel sur les 30 minutes observées : aucune erreur runtime.
- Neon, lecture SQL : 0 adhésion, 0 membre, 1 profil utilisateur, 1 rôle super_admin ; force_password_change=true.

### Statut de recette — non clôturé
Le code est déployé, mais les tests de parcours authentifiés ne sont pas déclarés réussis : aucun compte membre avec adhésion liée n’est présent dans la base observée, et le test de connexion réel avec les identifiants du Bureau n’a pas été effectué. Les tests de jetons Neon Auth/RLS et l’invite d’installation PWA doivent encore être réalisés dans un navigateur connecté. Ne pas cocher les phases Auth, RLS, Espace adhérent, Bureau ou PWA comme terminées avant ces preuves.


## 14. Exécution — refonte du parcours d’adhésion familiale (15 décembre 2026)

### Migration Neon appliquée en production
- Migration versionnée : `drizzle/migrations/0008_adhesion_famille_identite.sql`.
- Ajout des colonnes `ayant_droit_filiation`, `effectif_total`, `montant_adhesion` et `montant_carences`. Les instantanés tarifaires sont stockés pour préserver le montant appliqué à chaque demande.
- `membres.date_naissance` est désormais nullable ; aucune donnée historique n’a été supprimée.
- La contrainte de formule accepte désormais `famille`.
- Index de recherche sur les pièces, index unique sur le numéro de pièce normalisé et index de consultation des documents ajoutés.
- RPC `creer_adhesion_publique` mise à jour : le tuteur est créé comme membre, l’effectif comprend le tuteur, les personnes couvertes ne requièrent plus de date de naissance ni de portrait, les pièces attendues sont contrôlées côté SQL et les appels répétés avec le même UUID sont idempotents.
- RPC `lier_compte_adhesion` accepte le téléphone WhatsApp ou le téléphone secondaire pour rattacher le compte.
- `verifier_membre_public` conserve la compatibilité avec les anciennes pièces tuteur non liées à un membre.

### Vérifications réalisées
- La migration a été appliquée sur la branche Neon de production `br-empty-morning-beb417e5`, base `garrot`.
- Lecture de contrôle après migration : les 4 nouvelles colonnes sont présentes ; `date_naissance` accepte NULL ; les 3 index attendus sont présents.
- Compteurs après migration : 1 adhésion, 1 membre et 4 documents. Les données préexistantes sont conservées.
- Test isolé de la RPC avec 1 tuteur + 3 personnes couvertes : 4 fiches membres, 9 documents, 25 000 FCFA de droits d’adhésion et 16 000 FCFA de carences. Un second appel avec le même UUID ne crée pas de second dossier.
- Le dossier préexistant GAR-00003 n’a pas été transformé automatiquement : les numéros de pièce tuteur et membre s’y recoupent, ce qui empêche un rattachement rétroactif fiable sans vérification humaine.

### Changements applicatifs préparés dans ce cycle
- Calcul tarifaire par effectif total, tuteur compris ; ajout du tarif familial progressif et de tests unitaires.
- Une section de personne couverte par défaut ; ajout d’une section supplémentaire seulement après complétion des champs requis.
- Suppression du portrait et de la date de naissance des personnes couvertes.
- Ayant droit limité au nom, à la filiation, aux deux téléphones et à l’adresse ; aucun document ni e-mail.
- Téléversement des pièces en parallèle ; enregistrement Neon confirmé avant le lancement asynchrone du PDF.
- Après enregistrement, le serveur vérifie le numéro d’adhésion et le téléphone, ouvre une session membre applicative sans mot de passe ni code à saisir, rattache la session à la fiche existante et redirige vers `/me`. Le PDF est généré en tâche secondaire et ne bloque jamais l’accès au tableau de bord.
- La génération du PDF ne conditionne plus le succès de l’enregistrement.

### Limites à ne pas masquer
- La connexion membre fonctionne par identifiant d’adhésion + téléphone WhatsApp ou secondaire. La vérification est côté serveur, les tentatives sont limitées et l’ancienne session membre perd l’accès lors d’un nouveau rattachement. Aucun mot de passe, OTP, SMS ou fournisseur Senndo n’est utilisé pour les membres. La connexion Bureau conserve son accès distinct.
- Le plugin OTP téléphonique Neon Auth est désactivé et aucun webhook SMS n’est configuré. Ne pas présenter une connexion ID + téléphone comme opérationnelle tant qu’un mode d’authentification sécurisé n’a pas été choisi et raccordé.
- La lecture OCR utilise `TextDetector` lorsqu’il est disponible, avec un repli Tesseract.js en français/anglais ; la saisie manuelle reste possible si la lecture échoue. Le moteur OCR est chargé à la demande.
- La recette fonctionnelle finale doit être confirmée dans un navigateur réel avec les deux téléphones d’un dossier, ainsi que le parcours d’adhésion complet sur un appareil utilisateur.

### Vérifications de livraison
- Commit applicatif final pour la connexion membre : `8cb18a20737d8498df321c50ef012a4742b43b54`.
- Le script de build exécute désormais les tests, le contrôle TypeScript `tsc -b --pretty false`, la génération OG puis Vite.
- Résultat Vercel : 16 tests réussis, TypeScript sans erreur, build Vite réussi, déploiement production READY : `dpl_BewUjGcLpAYSW8UUoSwaxVbHfcG2`.
- Les alias de publication sont administrés dans Vercel et ne sont pas inscrits dans le dépôt.
- Aucun runtime error détecté dans les 15 minutes suivant le déploiement.
- Migration 0009 vérifiée en production : colonnes d’archivage/retrait, contraintes de statut et RPC présents.
- Migration 0010 appliquée : backfill des tuteurs dans les anciens dossiers en attente, rattachement des documents et recalcul des tarifs avec le tuteur inclus.
- Migration 0011 appliquée : connexion par identifiant + l’un des deux téléphones, index de recherche, limitation des tentatives et rattachement de la session membre existante.
- Dossier historique `GAR-00003` corrigé : 2 fiches membres dont 1 tuteur, 4 documents liés, formule duo, 15 000 FCFA d’adhésion et 8 000 FCFA de carences.

### Points restant à clôturer
- Recette manuelle dans un navigateur réel : vérifier la connexion avec chacun des deux numéros d’un dossier et confirmer l’affichage du tableau de bord sur mobile.
- La connexion membre n’utilise aucun service externe de téléphone : LE GARROT vérifie directement les données déjà enregistrées dans Neon. Aucun raccordement Senndo AgriCapital n’a été effectué.
- Le retrait et l’archivage réversibles sont ajoutés par la migration 0009, appliquée en production : les demandes en attente sans paiement peuvent être archivées ; les personnes couvertes peuvent être retirées avant paiement. Les membres tuteurs et les dossiers ayant un historique financier sont protégés ; le remplacement reste obligatoire pour une adhésion validée.
- Le backfill 0010 rend les anciennes demandes cohérentes avec la règle actuelle : le tuteur est désormais une fiche membre et fait partie de l’effectif tarifé.
- Tests isolés des deux RPC d’archivage/retrait : succès sur une demande sans paiement ni dossier, historique conservé et statuts mis à jour.
- Terminer l’audit CRUD/export et la performance globale avant de déclarer l’ensemble du projet clôturé.


## 15. Cycle — registre de gestion, opérations CRUD contrôlées et exports (15 décembre 2026)

### Audit initial
- Le registre Bureau ne proposait qu’une liste sommaire des adhérents ; il n’existait pas d’interface centrale pour sélectionner un dossier, consulter ses pièces, modifier les coordonnées, restaurer une demande archivée et exporter les données.
- Les fonctions de gestion existantes couvraient déjà l’archivage et le retrait réversibles, mais pas la restauration depuis l’interface ni la modification sécurisée des fiches.
- Les paiements et reconstitutions doivent rester des historiques comptables immuables ; aucune suppression physique n’est autorisée sur ces lignes.
- Le chargement des reconstitutions était plus large que nécessaire. La requête est désormais limitée aux adhésions visibles et aux anciennes lignes sans rattachement explicite, tout en conservant l’application des politiques RLS.

### Migration 0015 — appliquée en production
- Table `journal_operations` ajoutée avec RLS : lecture réservée au Bureau ; écriture via les fonctions SQL sécurisées.
- RPC `modifier_adhesion_bureau` : liste blanche de champs, contrôles des coordonnées, aucun changement possible sur les tarifs, statuts, paiements ou références.
- RPC `modifier_membre_bureau` : contrôle du rôle, de l’état du membre, des dossiers décès et de l’unicité du numéro de pièce ; motif obligatoire.
- RPC `restaurer_adhesion` : restauration uniquement des demandes archivées encore en attente, sans historique financier ou administratif.
- RPC `annuler_pret_bureau` : annulation logique des seules demandes non traitées, avec motif et journalisation ; ajout du statut `annule`.
- Les fonctions d’archivage et de retrait écrivent désormais également dans le journal des opérations.
- Une branche de sauvegarde/test issue de la production a été créée avant application : `br-empty-sound-benha6kc`.

### Vérifications de base de données
- Migration exécutée d’abord sur la branche de test, puis sur la branche de production `br-empty-morning-beb417e5`, base `garrot`.
- Contrôle post-migration : 4 nouvelles RPC présentes, contrainte de statut des prêts incluant `annule`, table de journal créée.
- Compteurs production après migration : 1 adhésion, 2 membres, 0 paiement, 0 dossier décès, 0 prêt, 0 reconstitution, 0 relance, 0 opération journalisée. Les données métier existantes n’ont pas été modifiées.

### Changements applicatifs préparés
- Nouveau registre Bureau : recherche et sélection d’une adhésion, consultation de la fiche, des membres et des pièces privées.
- Modification contrôlée des coordonnées de l’adhésion et de l’identité des membres, avec motif pour les modifications de membre.
- Archivage/restauration des demandes non traitées et retrait des personnes selon les règles existantes.
- Export CSV par catégorie et export JSON complet ; ajout du journal des opérations récentes.
- Les paiements et reconstitutions restent consultables/exportables mais non modifiables ni supprimables.
- Autosauvegarde locale sérialisée pour empêcher qu’une ancienne écriture de brouillon écrase une nouvelle ; sauvegarde de sécurité à la mise en arrière-plan et à la fermeture de page.
- Ajout d’un suivi visuel de transmission des pièces au formulaire d’adhésion.
- Actualisation plus fréquente et immédiate des données après les actions du Bureau.

### Statut
- Migration SQL : appliquée et vérifiée sur la production.
- Code applicatif : fusionné sur `main` (commit `940f9e4f4de3b41e4eb46e2dc430c004ad922a17`).
- CI GitHub : succès complet sur le commit final ; lint, 20 tests et build de production réussis.
- Une première construction Vercel a signalé un usage de `.finally()` non disponible sur le type `PromiseLike` ; correction intégrée dans le commit final et validée par la CI.
- Déploiement Vercel de production : bloqué par la limite de 100 déploiements par jour (HTTP 402, nouvelle tentative indiquée après 24 h). La version publiée n’intègre donc pas encore ce cycle ; le dernier déploiement READY observé sert toujours l’ancien commit `7fe218f632b5e1fa789e5608594727cd1df67dbb`.
- Recette des parcours authentifiés (modification, retrait, restauration, export et accès aux pièces) : à effectuer dès que le commit final est déployé avec succès.
- Aucun paiement, dossier décès ou autre historique financier n’a été supprimé ou modifié pendant cette intervention.


## 16. Cycle — invitations administrateurs et harmonisation de la vitrine (15 décembre 2026)

# Journal d’exécution — Invitations administrateurs et refonte de la vitrine

Date : 15 décembre 2026  
Dépôt : `AgriCapital-Web/le-garrot`  
Branche : `main`

## Invitations et gestion des accès

- Activation de l’envoi des invitations par e-mail dans Neon Auth (plugin Organization).
- Activation de la vérification obligatoire des adresses e-mail par code OTP, avec envoi automatique à l’inscription.
- Ajout de la migration `0016_invitations_administrateurs.sql` : configuration de l’organisation d’invitation, registre des invitations, expiration, annulation, acceptation unique et attribution du rôle métier après vérification de l’adresse.
- Les invitations sont réservées au super administrateur ; les rôles `super_admin` ne peuvent pas être attribués par ce parcours.
- Ajout de l’interface d’invitation, du registre des invitations et du parcours de création/activation de compte.
- Le compte n’obtient ses autorisations applicatives qu’après acceptation de l’invitation Neon Auth et validation de l’adresse correspondante par la base.

## Migration

- Sauvegarde de la branche de production avant migration : `br-falling-hill-bed2i3r4`.
- Migration testée en transaction sur cette branche de sauvegarde : 28 instructions exécutées sans erreur.
- Contrôle de production à réaliser après application de la migration.
- Le parcours complet d’envoi et d’acceptation doit être testé avec une adresse de test réelle après déploiement ; aucun e-mail d’invitation n’a été envoyé pendant ce cycle.

## Vitrine publique

- Navigation responsive simplifiée, avec menu mobile accessible et fermeture à chaque changement de page.
- En-tête, pied de page et bouton WhatsApp harmonisés.
- Système de liens internes vers les sections des pages Prestations, La mutuelle, Fonctionnement et FAQ.
- Espacements, largeurs de contenu et tailles de texte revus pour mobile, tablette et ordinateur.
- Réduction des débordements horizontaux et amélioration des zones d’ancrage sous l’en-tête fixe.
- Ajustement des pages Accueil, Prestations, Actualités, Contact et Simulateur.

## Contrôles et limites

- Migration testée sur la branche de sauvegarde.
- Les tests d’intégration Auth et e-mail, la recette responsive sur appareils réels et le test final du parcours d’invitation restent à effectuer.
- Ne pas considérer l’envoi réel ni l’acceptation d’une invitation comme validés avant ce test de bout en bout.


## Journal d’exécution — 16 décembre 2026
- Migration PostgreSQL `0021_actualites_media_feedback` préparée, testée sur une branche temporaire puis appliquée à la branche principale `br-empty-morning-beb417e5`.
- Ajout de `actualites.media_diaporama` (maximum dix références) et de la table `avis_visiteurs`, avec insertion publique limitée et lecture protégée par `feedback.view`.
- Les rôles actifs du Bureau Exécutif reçoivent la permission `feedback.view` ; le rôle `adherent` ne la reçoit pas.
- Évolution de l’éditeur pour téléverser les images et vidéos hors base, et création d’un diaporama éditorial sur la vitrine.
- Ajout du questionnaire anonyme différé et de son tableau de consultation dans le Bureau Exécutif.
- Ressources photographiques supplémentaires intégrées au diaporama de la page d’accueil.
- Les données personnelles des membres ne sont pas ajoutées au dépôt. La validation de compilation, le commit et le déploiement restent à effectuer après contrôle de la livraison.

- Correctif de sécurité : l'insertion publique des avis passe par `enregistrer_avis_visiteur` (SECURITY DEFINER, validation du type et de la taille). L'insertion directe dans la table est révoquée pour les rôles anonymes et authentifiés ; la lecture reste réservée au Bureau Exécutif.


## 17. Correctif — accès indépendant du domaine et adhésion en attente de paiement (17 décembre 2026)

### Changements préparés sur main
- La version produit reste **2.0.0 (affichée 2.0)**. Aucune évolution de version n'est autorisée sans instruction explicite du responsable.
- La politique d'origine est désormais fondée sur l'hôte réel de la requête (y compris `x-forwarded-host`) et non sur une liste de domaines ou de sous-domaines inscrits dans le code.
- L'API de stockage des pièces utilise la même politique dynamique ; un nouveau domaine de publication ne nécessite donc pas de modification de liste.
- Les liens d'activation du Bureau sont construits depuis l'origine/hôte courant de la requête ; aucun domaine Vercel de secours n'est imposé.
- Le parcours public d'adhésion n'essaie plus d'ouvrir une session membre ni de rediriger vers la page de connexion après l'enregistrement.
- La confirmation conserve le numéro de dossier et affiche explicitement l'état « En attente de paiement », l'effectif et les montants enregistrés.
- La base de production confirme les valeurs par défaut de `adhesions.statut = 'attente_paiement'` et `adhesions.validation_statut = 'en_attente'`. Les trois RPC de la migration 0029 sont présentes.
- Ajout de tests de politique d'origine : domaine courant arbitraire accepté, hôte transmis par proxy accepté, origine externe et HTTP distant rejetés.

### Vérifications et limites
- Lecture Neon effectuée le 17 décembre 2026 sur `LE GARROT / production` : statut par défaut et validation en attente confirmés ; trois RPC 0029 confirmées.
- Les tests automatisés, le lint, le contrôle TypeScript et le build doivent encore être exécutés sur le commit final.
- La recette de connexion réelle et la vérification du parcours complet dans un navigateur restent à effectuer après publication. Les opérations privées conservent l'exigence d'une session Neon Auth valide ; aucun accès privé n'est ouvert pour masquer un défaut de connexion.
- Le déploiement Vercel reste conditionné à la levée de la limite de plateforme constatée précédemment.


## Correctif responsive global — 18 décembre 2026

### Constat et corrections
- La section héro de l’accueil utilisait une rangée de 20 indicateurs de diaporama sans retour à la ligne : sa largeur cumulée pouvait dépasser la largeur utile d’un petit écran.
- La grille du héro n’imposait pas explicitement une colonne unique sur mobile ni `min-width: 0` aux éléments de grille/flex ; le panneau vidéo et certains textes pouvaient conserver une largeur intrinsèque trop grande.
- Le héro impose désormais une grille mobile à une colonne, des largeurs fluides, des colonnes de grille bornées, des blocs de texte cassables et des indicateurs qui peuvent revenir à la ligne. La vidéo et son panneau sont limités à la largeur disponible.
- Des garde-fous CSS globaux ont été ajoutés pour les éléments de grille/flex, les conteneurs, les médias, les contrôles et les textes. Ils s’appliquent à toutes les pages de l’application, et pas uniquement à l’accueil.

### Vérification et limites
- Contrôle du code source : les causes structurelles ci-dessus ont été identifiées et corrigées dans `src/pages/Index.tsx` et `src/index.css`.
- La vérification visuelle multi-largeurs (320, 360, 375, 390, 414, 768, 1024 et 1440 px), les tests et le build restent à exécuter avant de déclarer l’absence totale de débordement.
- Blocage de publication constaté avant ce correctif : le dernier déploiement Vercel de production est en erreur car le plan Hobby limite le déploiement à 12 fonctions Serverless. Le correctif ne sera pas visible sur le site tant qu’un déploiement autorisé n’aura pas abouti.


## Reprise des parcours adhésion, signature et collecte de contacts — 18 décembre 2026

- Signature manuscrite : le canevas est dimensionné en pixels CSS avec un facteur DPR explicite ; la restauration d’une signature ne réutilise plus les dimensions physiques comme dimensions CSS. Le redimensionnement conserve le tracé et la capture du pointeur évite les interruptions lors d’un mouvement hors du canevas.
- Adhésion publique : après l’enregistrement Neon, l’application ouvre la session membre avec la référence créée et le téléphone du tuteur, lie le compte à l’adhésion, puis redirige vers `/me?welcome=1`. Le parcours Bureau conserve son contexte et ne bascule pas sur le compte du nouvel adhérent.
- Formulaire : la signature importée et la capture photo utilisent un seul sélecteur d’image ; l’effacement est une icône dans l’en-tête de la zone. L’étape 2 et les libellés métier sont harmonisés sous « Sous-tuteur(s) », y compris la fiche PDF.
- Questionnaire : collecte du nom, des prénoms, du téléphone, de l’e-mail facultatif, du département/Diaspora et du consentement explicite au contact. L’identifiant aléatoire du navigateur permet d’éviter de reproposer le questionnaire après une réponse finalisée ; seule son empreinte est conservée côté serveur.
- Bureau Exécutif : la page Avis devient « Avis & contacts », affiche les coordonnées avec les réponses et propose l’export CSV des contacts.
- Migration `0030_avis_contacts_device_dedupe` : ajout des colonnes de contact, de l’empreinte appareil, de la contrainte anti-doublon, du RPC de vérification et du RPC d’enregistrement sécurisé. Le libellé relationnel des membres existants et des nouveaux dossiers passe de « Personne couverte » à « Sous-tuteur ».
- La migration doit être testée sur une branche Neon temporaire avant application à la branche de production. Les tests de bout en bout et le déploiement restent à confirmer après construction.


## Correctif de connexion membre et Bureau — 18 décembre 2026

- Diagnostic : les parcours membre et Bureau appelaient un helper `neonRpc` qui demandait un jeton via un client Neon Auth distinct (`neonManagedAuth.token()`). Ce mécanisme échouait dans le contexte de session navigateur et affichait « Session sécurisée indisponible », alors que le reste de l’application utilisait déjà les appels RPC du client Neon principal.
- Correctif : `lier_compte_adhesion` et `verifier_connexion_bureau` utilisent désormais le même client Neon que les lectures protégées et le chargement des permissions (`neon.rpc`). Les contrôles de rôle et les RPC côté base restent actifs ; aucune authentification n’est contournée.
- Interface : le formulaire de connexion membre affiche désormais « Pas encore membre ? Adhérer ».
- Vérifications à exécuter après publication : compilation TypeScript, tests automatisés, build Vercel, réponse des pages de connexion, rejet contrôlé d’identifiants invalides et test réel des deux parcours avec les titulaires de comptes.
- Limite de recette : aucun mot de passe réel ni numéro de téléphone personnel d’un membre ne doit être transmis dans la conversation ou utilisé sans autorisation.


---

## Journal d’exécution — 19 décembre 2026 — reprise sur LE GARROT

### Cibles retenues
- Dépôt : `AgriCapital-Web/le-garrot`, branche `main`.
- Vercel : projet `le-garrot`, équipe AgriCapital Admin.
- Neon de production : projet `LE GARROT Production 2026`, branche `production`.
- L’ancienne base `Le Garrot DB` est conservée en l’état comme référence de récupération ; aucune suppression ni copie de ses données n’a été faite.

### Défauts constatés et corrections
- Le journal Drizzle omettait les migrations `0002` à `0020`, bien que leurs fichiers SQL existent. Le journal est complété afin que la chaîne ne saute plus les dépendances.
- Le socle Drizzle dépend aussi des migrations complémentaires `database/migrations/0007` à `0018` pour le registre RBAC, les permissions, les références d’authentification et l’activation des comptes. Leur ordre d’application est désormais documenté.
- Le rôle Neon Data API natif `anonymous` doit hériter du rôle de compatibilité `anon` utilisé par les politiques SQL historiques.
- La formule SQL de création d’adhésion ne distinguait pas `famillePlus` à partir de cinq personnes et la contrainte de la table ne l’autorisait pas. La migration `0039` aligne la contrainte, le RPC et les données sur `src/lib/mutuelle.ts`.
- Les migrations historiques créaient ou modifiaient directement les tables internes `neon_auth.user` et `neon_auth.account`. La migration `0040` retire ces écritures directes : création et réinitialisation de mot de passe passent par les flux officiels Neon Auth ; seules les tables métier `user_profiles`, `user_roles` et `user_role_assignments` sont gérées par les RPC applicatifs.
- La révocation d’un compte Bureau conserve désormais son identité Neon Auth et son historique, mais retire les rôles et désactive le profil.

### Base de production
- Les migrations Drizzle `0000` à `0038` et les migrations complémentaires RBAC/Auth `0007` à `0018` ont été appliquées sur la branche `production` du nouveau projet Neon.
- La migration corrective `0039` a été appliquée : contrainte `famillePlus`, RPC `creer_adhesion_publique` corrigé et recalage des formules existantes.
- La migration `0040` a été appliquée : RPC de création de compte Bureau par identifiant Neon Auth déjà créé, réinitialisation par OTP, activation sans écriture interne Neon Auth et révocation non destructive.
- Les tables métier de la nouvelle base sont initialisées sans reprise des données de l’ancienne base, conformément à l’autorisation de repartir sur une base neuve.

### Vérifications restantes avant clôture
- Mettre à jour les variables de production Vercel vers le nouvel endpoint Neon.
- Déployer le commit final sur `main`, contrôler le build et les routes serveur.
- Initialiser le compte `garrotadmin` par l’API officielle Neon Auth avec mot de passe temporaire, puis vérifier le parcours de changement obligatoire au premier accès.
- Tester les politiques RLS et les RPC avec les rôles `anonymous`, `authenticated` et `super_admin`, puis tester les parcours d’adhésion et de gestion Bureau de bout en bout.
- Le parcours membre numéro + téléphone reste provisoire : le contrôle est suivi d’une connexion Neon Auth officielle, mais aucun OTP indépendant n’est encore délivré au membre. Un fournisseur SMS/WhatsApp ou un e-mail vérifié doit être configuré avant de qualifier ce parcours d’authentification forte.


## Journal de vérification — 19 décembre 2026, 16:35 UTC

### Contrôles confirmés
- Branche contrôlée : `main`, commit de référence `f2846a0e34c48d99cf0d19f5ebfba72ede773eb4`.
- GitHub Actions, tâche `quality` : succès confirmé sur ce commit ; étapes Lint, Tests et Production build terminées avec succès.
- Neon de production : projet `LE GARROT Production 2026`, branche `production`, base `neondb`. Les 41 migrations Drizzle et les 12 migrations complémentaires RBAC/Auth sont enregistrées.
- Les 34 tables du schéma `public` ont RLS activé ; 53 politiques RLS sont présentes. Le rôle de compatibilité `anon` existe et le rôle Neon `anonymous` en hérite.
- La contrainte et le RPC d’adhésion acceptent désormais `famillePlus` à partir de cinq personnes. La migration 0040 conserve les identités Neon Auth et retire les écritures directes dans les tables internes d’authentification.
- Neon Auth de production : authentification e-mail/mot de passe activée ; `allow_localhost=false` après durcissement.
- Variables Vercel de production vérifiées sans révéler leurs valeurs : `VITE_NEON_AUTH_URL`, `VITE_NEON_DATA_API_URL` et `NEON_DATA_API_URL` pointent vers le nouvel endpoint de production ; `DATABASE_URL` porte le commentaire de configuration correspondant à `LE GARROT Production 2026`. Les deux secrets de bootstrap et l’adresse du compte initial sont configurés.
- L’ancienne base `Le Garrot DB` reste conservée comme référence ; aucune reprise de données n’a été faite dans la nouvelle base. La base neuve contient actuellement zéro adhésion, zéro utilisateur Neon Auth et zéro compte Super Administrateur.

### Livraison — blocage externe
- Le dernier déploiement Vercel READY observé utilise encore le commit `193f75a246b7a71590d40830e14aa5931f997e78`.
- Le commit `f2846a0e34c48d99cf0d19f5ebfba72ede773eb4` n’a pas de déploiement Vercel associé. Le contrôle Vercel du commit signale une limite de fréquence et indique de réessayer après 24 heures.
- Le compte initial `garrotadmin` n’a donc pas encore été créé : l’API de bootstrap et ses variables sont prêtes, mais l’initialisation attend le déploiement autorisé. Ne pas considérer le compte comme actif avant vérification dans Neon Auth.
- La vérification HTTP de la vitrine n’a pas pu être menée par l’outil de consultation Vercel ; l’alias de production `l’alias personnalisé actif` est bien attaché au dernier déploiement READY, mais la recette navigateur finale reste à faire après publication du commit courant.



## Règle permanente — publication sans domaine prédéfini

Aucun domaine public, sous-domaine ou alias Vercel n'est une dépendance du projet. Les alias sont ajoutés, retirés ou remplacés uniquement dans les paramètres de l'hébergeur. Le code doit toujours déduire l'origine depuis le navigateur ou les en-têtes de la requête validés. Les liens de validation e-mail doivent recevoir explicitement cette origine dynamique. Ne pas inscrire d'adresse canonique dans le code, les variables, les manifestes, les feuilles de route ou les exemples de déploiement.
