# Kit « Fiche d'adhésion automatique » — Mutuelle Le Garrot (version Neon)

## Mode d'emploi en 3 étapes
1. Décompresser ce zip à la **racine du dépôt** (dossier `fiche-kit/`). **Pas dans `public/`.**
2. Donner `PROMPT_POUR_GPT.md` au développeur (copier-coller le texte).
3. Il suit les consignes : le kit contient déjà tout ce qu'il faut.

## Contenu
| Fichier | Rôle |
|---|---|
| `PROMPT_POUR_GPT.md` | Consignes prêtes à coller au développeur. |
| `setup.sql` | À exécuter dans Neon : numérotation `GAR-00001…` illimitée + colonnes. |
| `server/fiche/generateFicheAdhesion.ts` | **Le moteur PDF** (design complet, adaptatif). Ne se modifie pas. |
| `server/fiche/getFicheData.ts` | Lecture de Neon → données du PDF. **Seul fichier à adapter.** |
| `server/fiche/renderFiche.ts` | `renderFiche(id)` → PDF. |
| `server/fiche/fiche-assets.ts` | Logo, cachet, signature du Président (intégrés, privés). |
| `server/fiche/loadImage.ts` | Lecture des images (base64, data URL, URL…). |
| `server/exemples-routes/` | Route PDF prête à copier : Next.js ou Express. |
| `frontend/SignaturePad.tsx` | Signature à l'écran (doigt/souris), PNG transparent bleu. |
| `frontend/exemple-utilisation.tsx` | Étape signature, bouton PDF, conversion de la photo en JPEG. |
| `assets/` | Images d'origine (logo, cachet, signature) — pour référence. |
| `exemples/` | PDF de référence (1 personne, 10 personnes) + script de test. |

## Comment ça marche
Le moteur reçoit une **liste de sections** :
- `fields` : champs libellé/valeur sur 2 colonnes (+ photo ronde ou QR code à droite) ;
- `table` : tableau à N lignes (personnes couvertes, ayants droit…).

Ajouter un champ : une ligne `{ label: 'Profession', value: a.profession }`.
Ajouter une colonne : `{ key: 'naissance', label: 'Date de naissance', weight: 1.2 }`.
Largeurs, retours à la ligne, hauteurs, sauts de page, numérotation des sections, « Page X / N » : automatiques.

Neon étant une base PostgreSQL sans stockage de fichiers : la photo et la signature sont gardées en base (texte base64) et le PDF est généré à la demande, jamais stocké.

## Numérotation des dossiers
`GAR-00001`, `GAR-00002`, `GAR-00003`… **sans limite** : au-delà de 99 999 le numéro s'allonge (`GAR-100000`). Attribué une fois à la création par la fonction SQL `next_adhesion_reference()` (`setup.sql`), colonne `reference` UNIQUE ; le PDF ne fait que le lire.

## Sécurité
- La route qui renvoie le PDF contient des données personnelles : réservée aux administrateurs.
- Ne jamais copier `fiche-assets.ts` ni les images `assets/` dans `public/` : le cachet et la signature du Président doivent rester privés.

## Ce qui a été testé ici
- Moteur PDF : 0, 1, 5, 10 et 25 personnes couvertes, vérification visuelle, TypeScript strict sans erreur.
- Chaîne complète « base → PDF » avec un **faux Neon** (lignes d'exemple, photo et signature en base64) : OK, 1 page pour un dossier simple.
- `SignaturePad` : exécuté dans un vrai navigateur (Chromium), la signature dessinée se retrouve dans le PDF.

## Ce qui n'a PAS pu être testé ici
- Connexion à votre vraie base Neon et vos vrais noms de tables/colonnes (exemples à aligner dans `getFicheData.ts`).
- Les paquets réels `@neondatabase/serverless` et `qrcode-generator` (hors ligne) : testés avec des équivalents de même API.
- Le SQL de `setup.sql` (pas de serveur PostgreSQL ici) : à exécuter une première fois sur une branche de test Neon.
