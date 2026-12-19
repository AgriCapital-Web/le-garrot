# Migrations complémentaires LE GARROT

Ce répertoire contient le volet RBAC/Auth complémentaire au schéma Drizzle. Il ne remplace pas `drizzle/migrations/`.

## Ordre d'application

1. Appliquer le socle Drizzle `0000` à `0010`.
2. Appliquer les migrations complémentaires `0007` à `0011` de ce répertoire (résolution d'identité et base des rôles).
3. Appliquer les migrations Drizzle `0011` à `0016` (liaison adhérent, résilience, tarifs, actualités, registre et newsletter).
4. Appliquer les migrations complémentaires `0012` à `0018` (enforcement RBAC, attribution unique, permissions, invitations, référence Auth et activation Bureau).
5. Appliquer les migrations Drizzle `0017` à la dernière migration du journal.

Les numéros se chevauchent entre les deux répertoires : ils ne désignent pas une seule séquence globale. Respecter l'ordre ci-dessus et les dépendances SQL, pas un tri alphabétique inter-répertoires.

## Règles
- Toute nouvelle migration Drizzle doit être inscrite dans `drizzle/migrations/meta/_journal.json`.
- Ne pas exécuter `IKOFFI_Dev/archive/`, qui contient des versions historiques.
- Les migrations historiques d'activation contiennent des fonctions directes sur les tables internes Neon Auth. La migration corrective finale les retire. Toute création, connexion, modification ou réinitialisation de mot de passe doit passer par Neon Auth officiel.
- Les données métier d'un compte sont stockées dans les tables publiques applicatives ; les tables internes `neon_auth.*` sont gérées par Neon Auth.
