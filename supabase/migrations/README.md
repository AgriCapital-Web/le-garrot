# Migrations Supabase — LE GARROT

Le schéma métier initial a été construit à partir des migrations historiques de `drizzle/migrations/` et `database/migrations/`, adaptées à Supabase Auth et Storage. Ces dossiers historiques sont conservés pour la traçabilité et ne doivent pas être exécutés tels quels contre une base neuve sans adaptation.

À partir de la bascule du 21 décembre 2026, les nouvelles évolutions propres à Supabase doivent être versionnées ici, dans l’ordre chronologique.

- `20261221170000_supabase_runtime_and_storage.sql` : buckets et politiques Storage, RPC d’authentification membre/Bureau, initialisation super administrateur, désinscription newsletter, push, relances planifiées et sécurisation du paiement.

Le fichier a été appliqué au projet Supabase `kydlpwodbskftqtfjdld`. - `20261224120000_bureau_profile_complete_and_password_reset.sql` : édition autonome du profil Bureau, RLS limitée au compte connecté et accès privé aux photos de profil.

Les migrations doivent rester idempotentes autant que possible. Ne jamais inclure de clé service-role, mot de passe, token de production ou autre secret dans les fichiers SQL.
