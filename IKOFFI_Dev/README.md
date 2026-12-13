# Dossier de travail — IKOFFI_Dev

**Responsable de conception et de développement : Inocent KOFFI**

Ce dossier rassemble les éléments techniques et les notes métier récupérés avant le nettoyage de l'ancien répertoire de travail.

## Archives récupérées

- `archives/finalisation.sql` : copie conservée de la migration de finalisation retrouvée dans le dépôt. Les migrations actives restent dans `supabase/migrations` et `drizzle/migrations`. Ne pas appliquer cette archive à une base sans validation de la cible.
- `notes/cartes-professionnelles.md` : exigences de production et de contrôle des cartes professionnelles.
- `notes/workflows-adhesion-et-espaces.md` : périmètre fonctionnel actualisé des adhésions, espaces membre et bureau, rôles et notifications.

Les notes relatives au cycle agricole AgriCapital ont été écartées de ce dossier, car elles ne concernent pas LE GARROT.

## Règles de conservation

- Ce dossier est une documentation de travail, pas une source de données de production.
- Les secrets, clés API et identifiants privés ne doivent jamais être déposés dans ce répertoire.
- Les règles métier actives sont celles validées dans le code et les documents officiels de LE GARROT.
- Les changements de base de données restent distincts du travail d'interface et nécessitent une validation explicite de la base cible.
