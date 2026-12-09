# Finaliser MA LE GARROT : données partagées, comptes, paiement réel, relances automatiques

Objectif : que l'adhésion, l'Espace Membre et l'Espace bureau fonctionnent pour de vrai, sur tous les appareils, avec des accès protégés.

## 1. Comptes et accès
- Connexion par e-mail + mot de passe et Google pour les adhérents tuteurs.
- Rôles : adhérent, bureau (gestionnaire), administrateur.
- L'Espace Membre ne montre que le dossier de l'adhérent connecté ; l'Espace bureau est réservé au bureau.
- Page de connexion `/connexion`, déconnexion dans le menu.

## 2. Données enregistrées dans Lovable Cloud
Remplacement du stockage navigateur par des tables partagées : adhésions, membres couverts, paiements, dossiers décès (avec pièces justificatives), prêts et remboursements, reconstitutions, relances.
- Règle anti-doublon (nom + prénoms + date de naissance) vérifiée côté serveur.
- Les règles de calcul restent dans le même fichier unique, déjà testé.

## 3. Paiement Mobile Money réel (Kkiapay, clés déjà enregistrées)
- Paiement de l'adhésion (10 000 / 15 000 FCFA), des carences mensuelles, des reconstitutions et des remboursements de prêt.
- Confirmation par Kkiapay vérifiée côté serveur avant de marquer un paiement comme reçu.

## 4. Dossier décès
Formulaire avec pièces jointes → vérification → validation/refus par le bureau → paiement, avec suivi visible par l'adhérent à chaque étape.

## 5. Relances automatiques
- Chaque jour, détection des retards de carences et de reconstitution.
- Envoi automatique par SMS/WhatsApp si un service d'envoi est connecté (Twilio ou WhatsApp Business) ; sinon, liste de relances en un clic dans l'Espace bureau, comme aujourd'hui.

## 6. Vérification
Parcours complet testé : adhésion → paiement → Espace Membre → prêt → dossier décès → validation bureau.

## Points à confirmer
- Plafond exact et progression du prêt scolaire (actuellement 50 000 FCFA + 50 000 FCFA par année, plafond 500 000 FCFA).
- Service d'envoi SMS/WhatsApp souhaité pour les relances automatiques.

## Détails techniques
- Tables `public.*` avec RLS ; rôles dans `user_roles` + fonction `has_role` (security definer).
- Bucket privé `pieces-deces` avec politiques par propriétaire / bureau.
- Fonctions : `kkiapay-verify` (vérifie la transaction et insère le paiement), `relances-quotidiennes` (cron quotidien).
- `src/lib/store.ts` remplacé par des hooks TanStack Query ; mise à jour d'AGENTS.md.
