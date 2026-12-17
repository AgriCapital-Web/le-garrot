# Assets internes

Ce dossier regroupe les ressources de référence qui ne doivent pas être exposées directement comme fichiers statiques publics.

- `fonts/Poppins-OFL.txt` : licence de la famille Poppins.
- `legacy/.htaccess` : ancienne configuration Apache conservée à titre d’archive ; l’hébergement est assuré par Vercel.
- `reference/Cachet AgriCapital.png` et `reference/Signature S. KONAN _ Legal Form.PNG` : originaux de référence intégrés dans les ressources officielles du PDF.
- `src/assets/Fiche_Adhesion_Modele_Vierge.pdf` : modèle PDF importé et empaqueté par Vite pour la génération des fiches.

Les fichiers réellement servis directement par le navigateur (logos, icônes PWA, polices utilisées, illustrations et médias publiés du CMS) restent dans `public/`. Ne pas y déplacer des documents internes, des originaux de signature ou des ressources qui peuvent être empaquetées par le code.
