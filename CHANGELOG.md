# LE GARROT — Journal des versions

## Version 2.0.0 — Version stable

Cette version constitue la base stable de LE GARROT. Elle reste la version de référence jusqu'à nouvel ordre.

- Refonte autonome de la page Actualités avec un diaporama éditorial animé, navigation manuelle, lecture/pause et transitions progressives.
- Affichage de vraies vidéos lorsque les articles contiennent un média vidéo ; les images restent des images avec des animations de profondeur, sans être simulées en vidéos.
- Lecture vidéo native dans les articles.
- Navigation propre à l'espace Actualités, sans l'en-tête ni le pied de page génériques du site.
- Actualisation du cache PWA pour servir la version 2.0.0.

## Correctif PWA — suppression de Progressier

- Suppression du script tiers Progressier dans la page HTML.
- Suppression de l'import du service worker Progressier ; le service worker LE GARROT gère désormais seul le cache et les notifications push.
- Incrément du cache applicatif à `le-garrot-app-v16` pour déclencher le remplacement des anciens actifs PWA.
- Conservation du manifeste, de l'installation native, des notifications push et du mode hors ligne.
