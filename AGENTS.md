# Guide de travail — LE GARROT

## Produit et identité
- Le produit est la **Mutuelle d’Assistance LE GARROT**.
- Le domaine public de référence est https://legarrot.ci.
- Utiliser exclusivement l’identité visuelle officielle LE GARROT pour le logo, le favicon et les métadonnées de partage.
- Ne pas réintroduire de marque, de logo ou de lien AgriCapital dans l’interface LE GARROT.
- Ne pas afficher Lovable ou une URL de prévisualisation comme adresse officielle.

## Règles métier
- La source unique des calculs et règles métier est `src/lib/mutuelle.ts` ; les tests associés doivent évoluer avec elle.
- Adhésion : 10 000 FCFA pour une personne ; 15 000 FCFA pour deux personnes.
- Pour une adhésion individuelle, la deuxième adhésion intervient une semaine après la première.
- Carences : 4 000 FCFA pour une personne et 8 000 FCFA pour deux personnes, sur huit mois.
- Une personne ne peut être inscrite qu’une seule fois.
- Décès pendant les carences : remplacement sans nouvelle adhésion ; le cycle de carences du remplaçant repart à zéro.
- Assistance décès après carences et sous réserve d’être à jour : 750 000 FCFA de 9 mois à 5 ans ; 850 000 FCFA de 6 à 9 ans ; 1 000 000 FCFA à partir de 10 ans.
- Les droits d’adhésion, de carences et de reconstitution ne sont pas remboursables.
- Les appels de reconstitution ne sont visibles que par les adhérents tuteurs concernés et à jour. Chaque adhérent ne voit que ses propres appels ; le Bureau autorisé dispose de la vue complète.
- Ne pas publier le délai d’accès au prêt tant que la mention « 98 mois » figurant dans la dernière mise à jour n’a pas été clarifiée. Ne pas transformer cette mention en huit mois par supposition.

## Accès et confidentialité
- Rôles applicatifs : adhérent, bureau et administrateur.
- L’Espace Membre ne doit exposer que le dossier lié au compte authentifié.
- L’Espace Bureau est réservé aux rôles autorisés et conserve la vue globale.
- Les restrictions doivent être imposées par les politiques RLS et les contrôles serveur ; un filtre React ne constitue pas une protection.
- Les pièces des dossiers décès restent dans un bucket privé. Les liens d’accès doivent être temporaires et contrôlés.
- Les appels de reconstitution nécessitent une attribution explicite aux adhérents concernés et une politique d’accès vérifiée côté base de données.

## Paiements et opérations sensibles
- Les paiements sont enregistrés uniquement après vérification serveur de la transaction Kkiapay.
- Les montants, références et effets d’un paiement doivent être vérifiés côté serveur.
- Les remplacements, validations de dossiers et opérations de prêt doivent être atomiques et autorisés par rôle.
- Ne pas introduire de paiements fictifs, de soldes calculés arbitrairement ou de données de démonstration dans les comptes réels.

## Architecture
- Frontend : React, TypeScript et Vite.
- Données de l’interface : TanStack Query.
- Backend et authentification : Supabase.
- Paiements : fonction serveur `kkiapay-verify`.
- Tests : Vitest ; qualité : ESLint et build de production.
- Les migrations SQL sont conservées dans le dépôt et doivent être relues avant toute application.

## Méthode de travail
- La branche de référence unique est `main`.
- Ne pas créer de branches supplémentaires sans demande explicite.
- Regrouper les changements cohérents dans un commit lisible.
- Avant livraison, exécuter lint, tests et build.
- Ne pas appliquer de migration, modifier des données ou connecter une autre base sans validation explicite de la cible par le responsable.
- Mettre à jour `README.md` et `roadmap.md` lorsque les décisions produit ou les étapes de livraison changent.
