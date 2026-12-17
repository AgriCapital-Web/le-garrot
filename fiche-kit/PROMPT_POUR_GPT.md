# Mission : fiche d'adhésion PDF automatique (Mutuelle Le Garrot) — base Neon

Le code qui dessine le PDF est **déjà écrit et testé**. Ne le réécris pas et ne cherche pas à « reproduire un modèle PDF ».
Ton travail : **brancher** ce code sur notre base **Neon (PostgreSQL)** et sur notre formulaire.

## Où est le code
Le kit est dans le dossier `fiche-kit/` du dépôt (zip décompressé). **Ce n'est PAS du contenu à servir : ne rien mettre dans `public/`.**
Déplacer le dossier `fiche-kit/server/fiche/` dans le code SERVEUR de l'application (ex. `src/server/fiche/`).
Raison : le cachet et la signature du Président sont intégrés dans `fiche-assets.ts` ; dans `public/` ils seraient téléchargeables par tout le monde.

## Contenu de `server/fiche/`
- `generateFicheAdhesion.ts` — le moteur PDF. **NE PAS MODIFIER.** Dépendances npm : `pdf-lib`, `qrcode-generator`.
- `fiche-assets.ts` — logo, cachet, signature du Président (intégrés en base64, aucun accès disque).
- `loadImage.ts` — convertit une image (data URL, base64, URL http, bytea hex) en octets.
- `getFicheData.ts` — **lit Neon et prépare les données. SEUL FICHIER À ADAPTER** (noms de tables/colonnes marqués `ADAPTER`).
- `renderFiche.ts` — `renderFiche(adhesionId)` → `{ pdf, reference }`. Utilise `DATABASE_URL` et `@neondatabase/serverless`.

## À faire, dans l'ordre
1. `npm i pdf-lib qrcode-generator @neondatabase/serverless` (si le projet utilise déjà `pg`, adapter `renderFiche.ts` : il suffit de fournir une fonction ``sql`…` ``).
2. Exécuter `setup.sql` dans Neon (référence automatique `GAR-00001`, colonnes `photo_b64`, `signature_b64`, `signed_at`, `validated_at`). L'adapter aux vrais noms.
3. Adapter **uniquement** `getFicheData.ts` aux vrais noms de tables/colonnes. Un champ = une ligne `{ label, value }`.
   Une colonne de tableau = `{ key, label, weight }`. Ajouter/retirer un champ ne demande aucun autre changement.
4. Créer la route serveur `GET /api/fiche/:id` qui appelle `renderFiche` et renvoie le PDF
   (exemples : `server/exemples-routes/next-app-router.ts` ou `express.ts`).
   **Route protégée** : réservée aux administrateurs / au bureau. Refuser si l'adhésion n'est pas validée.
   Sur Next.js : `export const runtime = 'nodejs'` (pas « edge »).
5. Ajouter `frontend/SignaturePad.tsx` à l'étape finale du formulaire d'inscription (voir `frontend/exemple-utilisation.tsx`) :
   la signature est dessinée à l'écran, envoyée en PNG (data URL) au serveur, stockée dans `signature_b64`.
6. Photo : convertir en JPEG réduit avant l'envoi (`photoToJpegDataUrl` fournie), stocker dans `photo_b64`.
   WebP / HEIC ne sont pas lisibles dans le PDF.
7. Sur l'écran d'administration, un bouton « Fiche d'adhésion (PDF) » qui ouvre `/api/fiche/<id>`.
   Rien n'est stocké : la fiche est générée à la demande (≈ 0,3 s) et reflète toujours les données à jour.

## Règles à respecter
- **Numérotation illimitée** : `GAR-00001`, `GAR-00002`, `GAR-00003`… sans limite (au-delà de 99 999 : `GAR-100000`, `GAR-100001`…).
  Le numéro est attribué UNE SEULE FOIS par la fonction SQL `next_adhesion_reference()` (voir `setup.sql`) à la création de l'adhésion,
  stocké dans la colonne `reference` (UNIQUE), puis simplement relu par le PDF. **Ne jamais le recalculer ni le générer côté PDF.**
- Les personnes couvertes et les ayants droit sont des **tableaux à N lignes** (1, 5, 10…) : ne jamais coder en dur un nombre de personnes.
- Ne pas changer le design (couleurs, positions, polices). Résultat attendu identique à `exemples/exemple_1_personne.pdf`
  et `exemples/exemple_10_personnes.pdf`.
- Photo et signature : PNG ou JPEG uniquement.
- Les secrets (`DATABASE_URL`) restent côté serveur.

## Critères d'acceptation
- [ ] Adhésion avec 1 personne couverte → fiche d'**1 page**.
- [ ] Adhésion avec 10 personnes couvertes → pagination automatique, en-tête de tableau répété, « Page X / N » correct.
- [ ] Photo ronde encadrée, signature de l'adhérent, signature du Président et cachet présents.
- [ ] Deux adhésions créées à la suite reçoivent `GAR-00001` puis `GAR-00002` ; test avec la séquence réglée à 99999 : on obtient `GAR-99999` puis `GAR-100000`.
- [ ] Référence identique dans l'en-tête, le pied de page et le QR code.
- [ ] La route PDF refuse un visiteur non connecté.
