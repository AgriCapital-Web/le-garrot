# Guide de travail — LE GARROT

## Identité et responsabilité
- Produit : Mutuelle d’Assistance LE GARROT.
- Domaine public : aucun domaine canonique imposé. L’application doit fonctionner sur toute origine HTTPS qui héberge effectivement le déploiement, sans domaine public codé en dur.
- Conception et développement : **IKOFFI_Dev — Inocent KOFFI**.
- Utiliser uniquement le logo officiel LE GARROT dans le site, le favicon, le manifeste et les aperçus sociaux.
- Ne jamais réintroduire de marque ou de logo AgriCapital dans l’interface.

## Règles métier
- Source des calculs : `src/lib/mutuelle.ts`, avec tests associés.
- Le tuteur est compté dans l’effectif total tarifé et possède une fiche membre.
- Adhésion : 11 000 FCFA pour 2 personnes (tuteur compris), 16 000 FCFA pour 3, 21 000 FCFA pour 4 et 26 000 FCFA pour 5 ; ajouter 5 000 FCFA par personne supplémentaire. La règle est `6 000 + 5 000 × (effectif total − 1)`.
- Carences : 2 000 FCFA par personne et par échéance de 30 jours, pendant huit échéances (16 000 FCFA par personne au total).
- Mensualités : 2 000 FCFA par personne et par mois.
- Formules calculées sur l’effectif total : 1–2 personnes `individuelle`, 3 `duo`, 4 `famille`, 5 et plus `famillePlus`.
- Une personne ne peut être inscrite qu’une seule fois.
- Décès pendant les carences : remplacement sans nouvelle adhésion ; le cycle du remplaçant repart à zéro.
- Assistance décès à jour : 750 000 FCFA de 9 mois à 5 ans ; 850 000 FCFA de 6 à 9 ans ; 1 000 000 FCFA à partir de 10 ans.
- Aucun remboursement des droits d’adhésion, de carences et de reconstitution.
- Appels de reconstitution : visibilité individuelle pour les adhérents concernés ; vue complète pour le bureau autorisé.
- Ne pas figer le délai d’accès au prêt tant que la règle exacte n’a pas été confirmée.

## Adhésion et identité
- Formulaire public, sans création de compte préalable.
- Coordonnées du tuteur : nom, prénoms, adresse, e-mail facultatif, téléphone WhatsApp et téléphone secondaire.
- Tous les indicatifs téléphoniques internationaux doivent être disponibles ; +225 est le choix initial.
- Une section de personne couverte est affichée par défaut ; le tuteur est compté en plus dans l’effectif total. Des sections supplémentaires peuvent être ajoutées après complétion des champs obligatoires précédents.
- Pour chaque personne couverte : nom complet, type de pièce, numéro de pièce, recto et verso lorsque le document en comporte. Aucune photo portrait ni date de naissance n’est demandée.
- Le passeport utilise une seule page d’identité.
- Le tuteur fournit sa photo et ses documents d’identité.
- Le numéro de pièce est prérempli par OCR (TextDetector natif en priorité, Tesseract.js en secours, français/anglais), avec correction manuelle possible.
- L’ayant droit renseigne uniquement nom complet, filiation/lien de parenté, adresse, téléphone WhatsApp et téléphone secondaire. Aucun document, portrait ou e-mail n’est demandé.
- Les montants sont recalculés automatiquement à partir de l’effectif total, tuteur compris, et enregistrés en instantané dans le dossier.
- Le retrait d’un membre ou l’archivage d’une demande est réversible et journalisé. Aucune suppression physique d’un dossier avec historique financier. Le tuteur ne peut pas être retiré seul ; une adhésion validée suit la procédure de remplacement.

## Accès et confidentialité
- Rôles applicatifs : adhérent, bureau et administrateur.
- L’adhérent ne consulte que son propre dossier et ses propres appels.
- Le bureau traite les adhésions, pièces, dossiers décès, prêts, reconstitutions et relances.
- L’administrateur dispose des droits du bureau et gère les comptes, rôles et paramètres.
- Les contrôles réels doivent être imposés côté serveur et par les politiques RLS ; masquer un bouton ne constitue pas une protection.
- Les pièces d’identité et justificatifs doivent être conservés dans un stockage privé, avec accès serveur contrôlé.

## Notifications
- Centre de notifications in-app et notifications push avec consentement.
- +225 : SMS ; indicatif international : WhatsApp.
- Ne jamais envoyer le même événement par SMS et WhatsApp à la fois.
- Préparer Senndo, Brevo et Resend ; garder tous les secrets côté serveur.
- Ne pas annoncer un envoi réel tant que les fournisseurs ne sont pas configurés et testés.

## Paiements
- Un paiement n’est confirmé qu’après vérification serveur auprès de Kkiapay.
- Ne jamais fabriquer un paiement ou un solde.
- Les opérations sensibles doivent être atomiques et autorisées selon le rôle.

## Fonctionnement applicatif
- Aucun écran métier ne doit fonctionner en simulation ou avec des données fictives.
- Toutes les données métier proviennent de Neon.
- Toute route protégée exige une session Neon Auth valide ; aucun contournement n’est autorisé lorsque le backend est indisponible.
- Les formulaires doivent confirmer l’enregistrement uniquement après réponse positive du backend.
- Les documents personnels sont conservés dans Vercel Blob privé ; les URL et métadonnées métier sont enregistrées dans Neon.
- Aucun secret ou endpoint privé ne doit être intégré au dépôt. Les variables nécessaires sont documentées dans `.env.example`.

## Architecture de production
- Authentification et données : Neon Auth + Neon Data API via le SDK officiel `@neon/neon-js`. Les appels navigateur vers Neon Auth passent obligatoirement par `/api/neon-auth`, relais same-origin qui valide l’origine HTTPS courante et refuse les requêtes cross-site ; ne jamais réintroduire un appel navigateur direct à l’URL Neon Auth ni une liste de domaines publics codée en dur.
- Fonctions serveur : Vercel Functions ; médias et pièces privées : Vercel Blob, avec contrôle d’accès côté serveur. Neon reste la source de vérité des données et métadonnées.
- Neon Data API : le rôle natif `anonymous` hérite du rôle de compatibilité `anon` pour les politiques historiques ; ne pas accorder de droits publics aux tables sensibles.
- Neon Auth : toute création, connexion, modification de mot de passe ou réinitialisation passe par l’API/SDK officiel. Ne jamais écrire directement dans `neon_auth.user` ou `neon_auth.account`.
- Accès membre par numéro d’adhésion + téléphone : contrôle d’identité provisoire uniquement, sans OTP indépendant. Ne pas le présenter comme une authentification forte ni le déclarer entièrement sécurisé tant qu’un canal OTP vérifié (SMS/WhatsApp ou e-mail vérifié) n’est pas configuré et testé.
- Paiements : Kkiapay, validation côté serveur obligatoire.
- `drizzle/migrations/` contient la séquence de schéma principale ; `_journal.json` doit référencer chaque migration sans saut. `database/migrations/` contient les migrations complémentaires RBAC/Auth (0007–0018), à appliquer dans leur ordre de dépendance avant les migrations Drizzle qui les utilisent. `IKOFFI_Dev/archive/` reste historique et non exécutable.

## Méthode de travail
- Branche de référence : `main`.
- Regrouper les changements d’une livraison dans un seul commit.
- Ne déclencher le déploiement qu’après finalisation et vérification de l’ensemble des changements.
- Avant livraison : lint, tests, build et vérification des ressources publiques.
- Ne pas modifier la base ni appliquer de migration avant confirmation explicite de la cible.
- Documentation de travail : `IKOFFI_Dev/`.
- **Feuille de route obligatoire :** lire et suivre intégralement [`IKOFFI_Dev/ROADMAP_MIGRATION_NEON.md`](IKOFFI_Dev/ROADMAP_MIGRATION_NEON.md) avant toute intervention. Toute IA doit mettre à jour son journal d’exécution avec des preuves réelles.


## Évolutions éditoriales et retours visiteurs — 16 décembre 2026
- Les images et vidéos des actualités sont téléversées dans Vercel Blob via `/api/article-media`. L'API vérifie la session Neon Auth et la permission `communication.manage`.
- Neon ne conserve que les URL des médias dans `actualites.image_couverture`, `actualites.contenu` et `actualites.media_diaporama`. Ne jamais enregistrer de données Base64 de médias dans PostgreSQL.
- Une actualité accepte une image de couverture et au plus dix médias complémentaires (images ou vidéos MP4/WebM). Le diaporama public présente la couverture pendant cinq secondes, puis les médias en boucle.
- Le questionnaire public recueille l’avis et les coordonnées de prospection : nom, prénoms, téléphone obligatoire, e-mail facultatif, département ou « Diaspora » et consentement explicite au contact. Ces champs sont enregistrés dans `avis_visiteurs`.
- Le questionnaire n’est plus anonyme. Les coordonnées et réponses sont consultables uniquement par les rôles du Bureau Exécutif disposant de `feedback.view`. Les politiques RLS restent obligatoires ; aucune lecture publique n’est autorisée.
- Un identifiant aléatoire persistant par navigateur est envoyé à `verifier_avis_appareil` et seule son empreinte est stockée. Après une réponse finalisée, le questionnaire ne doit plus réapparaître sur cet appareil.
- Les réponses publiques sont enregistrées exclusivement via `public.enregistrer_avis_visiteur`, fonction SECURITY DEFINER à arguments contrôlés. Ne pas rétablir l’insertion directe anonyme dans la table.
- Les animations doivent respecter `prefers-reduced-motion` et rester utilisables sur mobile.
