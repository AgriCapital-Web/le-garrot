# LE GARROT 2.0

**Mutuelle d’Assistance LE GARROT**  
Adresse d’accès : déterminée automatiquement par l’origine du déploiement actif (URL Vercel ou domaine personnalisé).

LE GARROT 2.0 réunit la vitrine publique de la mutuelle, les démarches d’adhésion, l’espace membre et les outils de gestion du **Bureau Exécutif**.

## Fonctionnalités

### Site public
- Présentation de la mutuelle, de son fonctionnement, de ses prestations et de ses actualités.
- Affichage des formules, des règles de cotisation et des informations pratiques.
- Parcours d’adhésion en ligne, formulaire multi-étapes et dépôt des pièces nécessaires.
- Génération d’un récépissé PDF après enregistrement du dossier.
- Questionnaire anonyme de retour visiteur, proposé après 30 secondes, avec deux parcours distincts : membre et non-membre, puis un écran de remerciement.
- Site responsive et expérience PWA sur les appareils compatibles.

### Espace membre
- Accès sécurisé aux informations liées au dossier du membre.
- Consultation des éléments de suivi et des notifications disponibles.
- Affichage des informations personnelles et des démarches selon les droits accordés.

### Bureau Exécutif
- Gestion des adhésions, des dossiers, des paiements, des prêts, des reconstitutions et des relances.
- Gestion des rôles et des autorisations.
- Consultation des avis visiteurs.
- Gestion éditoriale des actualités depuis l’interface : rédaction, aperçu, brouillon, publication et archivage.
- Ajout d’une image de couverture et de médias complémentaires (images ou vidéos), avec sélection des visuels déjà présents dans le dépôt.
- Jusqu’à 10 médias complémentaires par actualité.

### Documents officiels
- Récépissé de dépôt de dossier.
- Fiche officielle avec les éléments graphiques de la mutuelle, la signature du demandeur, la signature du président et le cachet, selon le circuit de validation du Bureau Exécutif.

## Tarifs et règles de fonctionnement

### Droits d’adhésion

| Formule | Droit d’adhésion | Carences sur 8 mois |
|---|---:|---:|
| Tuteur + 1 personne | 11 000 FCFA | 32 000 FCFA |
| Tuteur + 2 personnes | 16 000 FCFA | 48 000 FCFA |
| Tuteur + 3 personnes | 21 000 FCFA | 64 000 FCFA |
| Tuteur + 4 personnes et plus | 26 000 FCFA à partir de 5 personnes | 80 000 FCFA pour 5 personnes, puis +16 000 FCFA par personne supplémentaire |

### Carences et cotisations
- Durée de carence : 8 mois.
- Cotisation de carence : 2 000 FCFA par personne et par mois.
- Le montant total dépend du nombre de personnes couvertes.
- Les droits d’adhésion, de carence et de reconstitution ne sont pas remboursables.
- Les appels de reconstitution sont individualisés et visibles par les membres concernés.

### Assistance décès
- De 9 mois à moins de 6 ans d’ancienneté : 750 000 FCFA.
- De 6 ans à moins de 10 ans : 850 000 FCFA.
- À partir de 10 ans : 1 000 000 FCFA.
- Un décès survenu pendant la période de carence entraîne le mécanisme de remplacement prévu par les règles de la mutuelle, sans nouvelle adhésion à payer ; la période de carence du remplaçant repart à zéro.
- Le versement reste soumis aux conditions de régularité et aux règles applicables.

### Prêts
- Plafond de départ : 50 000 FCFA après validation de la période de carence.
- Progression du plafond : 50 000 FCFA par année supplémentaire d’ancienneté.
- Plafond maximal prévu par les règles applicatives : 500 000 FCFA.
- Toute demande reste soumise aux conditions et à la validation de la mutuelle.

## Architecture technique

- Interface : React, TypeScript et Vite.
- Base de données : PostgreSQL sur Neon.
- Authentification : Neon Auth et mécanismes d’accès applicatifs.
- API de données : Neon Data API.
- Stockage privé des documents et médias : Vercel Blob, avec contrôle d’accès côté API serveur.
- Fonctions serveur : API routes Vercel (`api/`), connectées à Neon PostgreSQL et Neon Data API.
- Hébergement : Vercel.
- Paiement : Kkiapay.
- Notifications : Senndo (SMS et WhatsApp).

Le projet utilise la branche Neon `production` pour PostgreSQL, Neon Auth et Neon Data API. `DATABASE_URL` et `GARROT_MEMBER_AUTH_SECRET` sont des variables serveur Vercel ; les URL Neon publiques sont utilisées par le client. Les documents privés sont stockés dans Vercel Blob. Le projet ne dépend pas d’un projet ni d’une base Supabase ; certaines dépendances transitives peuvent conserver un préfixe historique sans connexion à un service Supabase.

## Organisation du dépôt

- `src/pages` : pages publiques et parcours applicatifs.
- `src/pages/app` : interfaces du Bureau Exécutif et de l’espace membre.
- `src/components/site` : navigation, identité visuelle et composants de la vitrine.
- `src/lib` : règles métier, formats, documents et fonctions partagées.
- `public` : logos, visuels publics et ressources statiques.
- `api` : points d’entrée serveur déployés avec l’application.
- `migrations` : évolutions versionnées de la base de données.

## Publication des actualités

La rédaction et la publication s’effectuent entièrement depuis l’éditeur du Bureau Exécutif, dans l’application. Il permet de choisir une couverture, d’ajouter des images ou vidéos, de prévisualiser le résultat et de publier ou conserver un brouillon.

## Identité

- Nom : **Mutuelle d’Assistance LE GARROT**.
- Produit numérique : **LE GARROT 2.0**.
- Signature de réalisation : **InovDigit_Studio**.


## Garrot_Comm — communication interne du Bureau Exécutif

Garrot_Comm est l’espace privé de communication du Bureau Exécutif, accessible depuis `/be/garrot-comm`.

- Discussion de groupe, réponses, réactions, recherche et partage de documents.
- Réunions audio ou vidéo, immédiates ou programmées.
- Partage d’écran, lever de main, réactions en direct et tableau d’annotation collaboratif.
- Commandes de modération du micro et de la caméra, individuellement ou en groupe.
- Données et signalisation stockées dans Neon, avec politiques RLS et permission dédiée `garrot_comm.access`.
- Audio et vidéo transmis directement entre navigateurs avec WebRTC, sans fournisseur de visioconférence externe.

Les appels de groupe sont limités à six participants en mode pair-à-pair afin de préserver les ressources des appareils. Aucun serveur TURN n’est utilisé : selon le réseau, certains appels peuvent ne pas parvenir à établir une connexion. Les fonctions audio, vidéo et partage d’écran nécessitent un navigateur compatible et l’autorisation explicite de l’utilisateur.


## Indépendance du domaine et de l’hébergement

LE GARROT ne possède aucune adresse web canonique inscrite dans le code ou la documentation. L’application fonctionne sur l’URL fournie automatiquement par la plateforme d’hébergement, puis sur tout domaine ou sous-domaine rattaché au projet.

- Aucun domaine de production, sous-domaine ou alias Vercel ne doit être codé en dur.
- Les URL de callback et de redirection sont construites à partir de l’origine HTTPS réellement utilisée par le navigateur ou la requête.
- Les API valident l’origine par rapport à l’hôte courant transmis par la plateforme, sans liste fixe de domaines.
- Le rattachement, le retrait ou le remplacement d’un domaine se fait exclusivement dans les paramètres de l’hébergeur et ne nécessite aucune modification du dépôt.
- Les liens d’authentification doivent toujours recevoir explicitement l’URL de retour calculée depuis l’origine courante ; l’URL de site configurée chez le fournisseur d’authentification ne sert que de valeur de repli et ne doit pas être utilisée comme adresse de production.
- Ne jamais autoriser une URL de retour fournie par un paramètre utilisateur ; seule l’origine courante de l’application est une source valable.
- Configuration Supabase Auth requise pour le bootstrap : autoriser uniquement le chemin de callback avec le motif HTTPS multi-hôte `https://**/bootstrap-admin.html`. Ce motif laisse changer l’hôte sans ouvrir tous les chemins de redirection.
- Le Site URL du fournisseur reste un fallback et ne doit pas servir de callback explicite. Les e-mails doivent utiliser le lien de confirmation Supabase (`{{ .ConfirmationURL }}`) ou la valeur dynamique `{{ .RedirectTo }}`, jamais une URL de site figée.
