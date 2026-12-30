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

## Correctif mobile — Garrot_Comm

- Suppression de la mention « Espace sécurisé » dans l’en-tête.
- Sonnerie, alertes et programmation alignées sur une seule rangée ; commandes de sonnerie et d’alertes réduites à des icônes sur mobile.
- Initialisation automatique de l’audio et proposition d’autorisation des notifications au premier geste utilisateur, conformément aux restrictions des navigateurs ; les autorisations déjà accordées sont réutilisées.
- Réorganisation de la hauteur mobile pour tenir compte de la navigation fixe du Bureau et agrandir la zone de lecture des messages.
- Réduction de la hauteur des en-têtes, de la recherche et du formulaire de rédaction pour donner davantage d’espace aux échanges.
- Renouvellement du cache PWA vers `le-garrot-app-v17`.


## Correctif Garrot_Comm — appels et réunions unifiés

- Messagerie mobile agrandie et en-tête compact.
- Appels audio/vidéo, bascule caméra en cours d’appel, lien court partageable et ouverture directe de l’échange.
- Modification et suppression des programmations ; retrait sécurisé d’un participant par l’organisateur.
- Sonnerie et alertes préparées dès la première interaction avec l’application, sous réserve des autorisations système.
