# Workflows LE GARROT — périmètre fonctionnel

## Authentification et rôles

- Authentification prévue par e-mail et mot de passe uniquement.
- Aucun accès Google ni autre connexion sociale.
- Rôles applicatifs : adhérent, bureau et administrateur.
- Adhérent : accès à son propre dossier, aux personnes couvertes, aux paiements, carences, prêts, dossiers décès et notifications.
- Bureau : traitement des demandes d'adhésion, vérification des pièces, suivi des dossiers, paiements, prêts, reconstitutions et relances.
- Administrateur : tous les droits du bureau, gestion des comptes, attribution des rôles et paramètres de la plateforme.
- Les droits définitifs devront être appliqués côté serveur et dans les politiques RLS lors du raccordement de la base.

## Parcours d'adhésion

1. Choix de la formule individuelle ou duo.
2. Coordonnées du tuteur : nom, prénoms, adresse, e-mail facultatif, téléphone WhatsApp et téléphone secondaire.
3. Sélection du pays et de son indicatif téléphonique ; indicatif par défaut : +225.
4. Fiche complète de chaque personne couverte : identité, type de pièce, numéro de pièce, recto et verso si le document en comporte.
5. Fiche du tuteur : photo, pièce d'identité et numéro extrait automatiquement lorsque la technologie de lecture est disponible, avec correction manuelle possible.
6. Fiche de l'ayant droit : nom complet, adresse, téléphone WhatsApp, téléphone secondaire et e-mail facultatif.
7. Récapitulatif automatique des droits d'adhésion et des carences : 10 000 FCFA / 4 000 FCFA pour une personne ; 15 000 FCFA / 8 000 FCFA pour deux personnes. Les carences sont réparties sur huit mois.
8. Transmission au bureau, contrôle du dossier, demande de correction éventuelle, validation ou refus motivé.
9. Après validation, information du membre et activation du parcours de paiement, selon la configuration définitive.

## Notifications

- Notification dans l'application et notifications push après autorisation du membre.
- Un seul canal téléphonique par notification : SMS pour un numéro ivoirien (+225), WhatsApp pour un numéro international.
- Ne jamais envoyer le même événement simultanément par SMS et WhatsApp.
- Préparer les adaptateurs côté serveur pour Senndo (SMS et WhatsApp appairé), Brevo et Resend.
- Les clés, URL, identifiants de compte et paramètres d'appairage seront fournis séparément et stockés exclusivement côté serveur.
- Les notifications e-mail et les notifications push doivent respecter les préférences et les événements réellement validés.

## État du raccordement

L'interface doit pouvoir être construite et contrôlée indépendamment de la base de données. Tant que la base n'est pas connectée, les formulaires fonctionnent en mode de préparation visuelle et ne doivent pas prétendre avoir transmis ou enregistré une demande réelle.
