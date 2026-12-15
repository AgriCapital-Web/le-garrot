# Workflows LE GARROT — périmètre fonctionnel

## Authentification et rôles

- Authentification prévue par e-mail et mot de passe uniquement.
- Aucune connexion sociale.
- Rôles applicatifs : adhérent, bureau et administrateur.
- Adhérent : accès à son propre dossier, aux personnes couvertes, aux paiements, carences, prêts, dossiers décès et notifications.
- Bureau : traitement des demandes d'adhésion, vérification des pièces, suivi des dossiers, paiements, prêts, reconstitutions et relances.
- Administrateur : tous les droits du bureau, gestion des comptes, attribution des rôles et paramètres de la plateforme.
- Les droits définitifs devront être appliqués côté serveur et dans les politiques RLS lors du raccordement de la base.

## Parcours d'adhésion

1. Le tarif est déterminé automatiquement à partir de l’effectif total, tuteur compris ; une section de personne couverte est affichée par défaut.
2. Coordonnées du tuteur : nom, prénoms, adresse, e-mail facultatif, téléphone WhatsApp et téléphone secondaire.
3. Sélection du pays et de son indicatif téléphonique ; indicatif par défaut : +225.
4. Une section par personne couverte : nom complet, type de pièce, numéro de pièce, recto et verso lorsque le document en comporte. Aucune photo portrait ni date de naissance n’est demandée. Une section supplémentaire ne peut être ajoutée que si la précédente est complète.
5. Fiche du tuteur : photo, pièce d'identité et numéro extrait automatiquement lorsque la technologie de lecture est disponible, avec correction manuelle possible.
6. Fiche de l'ayant droit : nom complet, filiation/lien de parenté, adresse, téléphone WhatsApp et téléphone secondaire. Aucun document, portrait ni e-mail n’est demandé.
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

## Retrait et archivage des dossiers

- Une demande non validée, sans paiement ni dossier décès, peut être archivée avec un motif obligatoire. L’archivage est réversible et conserve les documents.
- Une personne couverte peut être retirée d’une demande en attente uniquement avant tout paiement ou dossier décès. Le tuteur ne peut pas être retiré seul.
- Pour une adhésion validée ou ayant un historique financier, utiliser le remplacement de membre ; aucune suppression physique n’est autorisée.

## État du raccordement

Le formulaire public enregistre le dossier dans Neon avant de lancer la génération du PDF. Après création du compte et rattachement par référence + l’un des numéros enregistrés, le membre est redirigé vers son tableau de bord. La connexion courante reste fondée sur e-mail et mot de passe ; l’authentification par téléphone/OTP nécessite un fournisseur SMS raccordé et n’est pas activée.
