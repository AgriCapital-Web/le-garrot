# Journal d’exécution — Invitations administrateurs et refonte de la vitrine

Date : 15 décembre 2026  
Dépôt : `AgriCapital-Web/le-garrot`  
Branche : `main`

## Invitations et gestion des accès

- Activation de l’envoi des invitations par e-mail dans Neon Auth (plugin Organization).
- Activation de la vérification obligatoire des adresses e-mail par code OTP, avec envoi automatique à l’inscription.
- Ajout de la migration `0016_invitations_administrateurs.sql` : configuration de l’organisation d’invitation, registre des invitations, expiration, annulation, acceptation unique et attribution du rôle métier après vérification de l’adresse.
- Les invitations sont réservées au super administrateur ; les rôles `super_admin` ne peuvent pas être attribués par ce parcours.
- Ajout de l’interface d’invitation, du registre des invitations et du parcours de création/activation de compte.
- Le compte n’obtient ses autorisations applicatives qu’après acceptation de l’invitation Neon Auth et validation de l’adresse correspondante par la base.

## Migration

- Sauvegarde de la branche de production avant migration : `br-falling-hill-bed2i3r4`.
- Migration testée en transaction sur cette branche de sauvegarde : 28 instructions exécutées sans erreur.
- Migration appliquée sur la branche de production ; tables et fonctions RPC relues et présentes après exécution.
- Le parcours complet d’envoi et d’acceptation doit être testé avec une adresse de test réelle après déploiement ; aucun e-mail d’invitation n’a été envoyé pendant ce cycle.
- CI GitHub : lint, tests et build de production réussis sur le commit applicatif.
- Déploiement Vercel demandé mais refusé par la limite de 100 créations de déploiement par jour (HTTP 402, nouvelle tentative possible après 24 h). Le code n’est donc pas encore en ligne.

## Vitrine publique

- Navigation responsive simplifiée, avec menu mobile accessible et fermeture à chaque changement de page.
- En-tête, pied de page et bouton WhatsApp harmonisés.
- Système de liens internes vers les sections des pages Prestations, La mutuelle, Fonctionnement et FAQ.
- Espacements, largeurs de contenu et tailles de texte revus pour mobile, tablette et ordinateur.
- Réduction des débordements horizontaux et amélioration des zones d’ancrage sous l’en-tête fixe.
- Ajustement des pages Accueil, Prestations, Actualités, Contact et Simulateur.

## Contrôles et limites

- Migration testée sur la branche de sauvegarde.
- Les tests d’intégration Auth et e-mail, la recette responsive sur appareils réels et le test final du parcours d’invitation restent à effectuer.
- Ne pas considérer l’envoi réel ni l’acceptation d’une invitation comme validés avant ce test de bout en bout.
