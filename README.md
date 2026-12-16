# LE GARROT — Mutuelle de solidarité et de prévoyance

Site public : (domaine configuré directement dans Vercel)

Le dépôt regroupe le site public, le parcours de demande d’adhésion, l’espace adhérent et le Bureau Exécutif.

## Architecture
- Frontend : React, TypeScript, Vite.
- Base PostgreSQL : Neon.
- Authentification : Neon Auth.
- API de données : Neon Data API.
- Stockage privé : Neon Object Storage.
- Fonctions serveur : Neon Function garrotapi.
- Hébergement : Vercel.
- Paiement : Kkiapay.
- Notifications : Senndo (SMS / WhatsApp).

Le projet ne dépend d’aucun projet Supabase ni d’aucune base Supabase. Le paquet @neon/neon-js fournit un adaptateur de compatibilité PostgREST/Auth ; certaines dépendances transitives portent encore le préfixe historique @supabase, sans connexion à un service Supabase.

## Parcours
- Demande d’adhésion publique : formulaire multi-étapes, téléversement des pièces et enregistrement dans Neon.
- Récépissé PDF : généré après l’enregistrement de la demande.
- Accès adhérent : création d’un compte puis rattachement sécurisé par référence et téléphone.
- Espace adhérent : consultation des informations et notifications qui concernent son dossier.
- Bureau Exécutif : gestion des adhésions, dossiers, paiements, prêts, reconstitutions et relances selon les rôles.
- Fiche PDF officielle : modèle avec logo, signature du président et cachet de la mutuelle, réservé à la validation du Bureau Exécutif.

## Règles métier
- Adhésion : 10 000 FCFA pour une personne ; 15 000 FCFA pour deux personnes.
- Carence : huit mois.
- Décès pendant la carence : remplacement direct, sans nouvelle adhésion payable ; les huit mois de carence du remplaçant repartent à zéro.
- Assistance décès : 750 000 FCFA de 9 mois à 5 ans ; 850 000 FCFA de 6 à 9 ans ; 1 000 000 FCFA à partir de 10 ans.
- Les droits d’adhésion, de carence et de reconstitution ne sont pas remboursables.
- Les appels de reconstitution sont individualisés et visibles par les adhérents concernés.

## Configuration
Variables frontend :...[truncated]