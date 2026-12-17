# Assets internes

Ce dossier regroupe les ressources de référence qui n'ont pas besoin d'être exposées comme fichiers statiques publics.

- `fonts/Poppins-OFL.txt` : licence de la famille Poppins.
- `legacy/.htaccess` : ancienne configuration Apache conservée à titre d'archive ; l'hébergement de l'application est assuré par Vercel.

Les fichiers réellement servis par le navigateur (logos, icônes PWA, polices utilisées par les pages, illustrations et médias du CMS) restent dans `public/`. Ils ne doivent pas être déplacés ici sans mettre à jour tous leurs chemins et les références enregistrées en base.
