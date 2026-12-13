# LE GARROT — Mutuelle d’assistance

**Site officiel :** https://legarrot.ci  
**Conception et développement :** IKOFFI_Dev — Inocent KOFFI

LE GARROT est une mutuelle d’assistance fondée sur la solidarité entre adhérents. La plateforme présente les prestations, prépare les demandes d’adhésion et organise les espaces destinés aux adhérents et au bureau.

## Parcours et espaces

- **Site public :** présentation, prestations, simulateur, contact et adhésion.
- **Demande d’adhésion :** coordonnées du tuteur, documents d’identité, personnes couvertes, ayant droit et récapitulatif des droits.
- **Espace Membre :** dossier personnel, cotisations, carences, prestations, prêts et notifications.
- **Espace Bureau :** examen des demandes, contrôle des pièces, décisions, dossiers décès, prêts, reconstitutions, relances et gestion des rôles.
- **Notifications :** centre in-app et préparation des notifications push, SMS, WhatsApp et e-mail.

## Règles essentielles

- Adhésion : 10 000 FCFA pour une personne ; 15 000 FCFA pour deux personnes.
- Carences : 4 000 FCFA pour une personne ; 8 000 FCFA pour deux personnes sur huit mois.
- La mensualité de carence est calculée automatiquement : 500 FCFA pour une personne ; 1 000 FCFA pour deux personnes.
- Une même personne ne peut pas être inscrite deux fois.
- En cas de décès pendant les carences, le membre est remplacé sans nouvelle adhésion et le cycle de carences du remplaçant repart à zéro.
- Assistance décès pour un membre à jour : 750 000 FCFA de 9 mois à 5 ans ; 850 000 FCFA de 6 à 9 ans ; 1 000 000 FCFA à partir de 10 ans d’ancienneté.
- Les droits d’adhésion, de carences et de reconstitution ne sont pas remboursables.
- Les appels de reconstitution sont visibles uniquement par les adhérents concernés ; le bureau autorisé dispose de la vue complète.
- Le délai exact d’accès au prêt reste à confirmer avant d’être appliqué comme règle définitive.

## Notifications et fournisseurs

Les adaptateurs sont préparés pour :
- Senndo : SMS et WhatsApp avec session appairée ;
- Brevo : e-mails et modèles transactionnels ;
- Resend : e-mails transactionnels ;
- Notifications push navigateur via service worker.

Règle de routage : numéro ivoirien (+225) vers SMS ; numéro international vers WhatsApp. Un même événement ne doit jamais être envoyé simultanément par les deux canaux. Les clés et secrets sont à fournir ultérieurement et doivent rester côté serveur.

## Mode interface et base de données

L’interface peut être parcourue avant le raccordement de la base. Dans ce mode, les formulaires et les espaces sont des interfaces de préparation : aucun dossier, document, paiement, compte ou message n’est réellement transmis ou enregistré.

Les variables Supabase sont documentées dans `.env.example`. Une instance réelle devra être fournie avant d’activer les comptes, les validations, les paiements et les données partagées. Aucune migration ni donnée de production n’est modifiée par le mode interface.

## Architecture

- React, TypeScript et Vite
- Tailwind CSS et composants UI
- Supabase prévu pour l’authentification, les données et le stockage privé
- Kkiapay prévu pour les paiements avec vérification serveur
- Vitest, ESLint et GitHub Actions
- Service worker pour la préparation des notifications push

## Installation

Prérequis : Bun récent ou Node.js.

```bash
git clone https://github.com/AgriCapital-Web/le-garrot.git
cd le-garrot
cp .env.example .env
bun install
bun run dev
```

Contrôles :

```bash
bun run lint
bun run test
bun run build
```

## Documentation technique

Les éléments récupérés et les notes de développement sont conservés dans le dossier `IKOFFI_Dev/`. Consulter également `AGENTS.md` et `roadmap.md`.

## Identité et référencement

Le logo officiel est servi depuis `/logo-le-garrot.png`. Les métadonnées Open Graph et Twitter utilisent `/og-image.png`. Le fichier robots autorise l’indexation des pages publiques et le sitemap est disponible à `/sitemap.xml`.
