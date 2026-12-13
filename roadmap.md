# Feuille de route — LE GARROT

## 1. Site public et identité
- [x] Remplacer la présentation générique par une documentation officielle en français.
- [x] Utiliser le domaine public https://legarrot.ci dans la documentation et les métadonnées.
- [x] Préparer les métadonnées Open Graph et Twitter pour le partage social.
- [x] Ajouter la mention de conception et les liens de contact dans le pied de page.
- [ ] Vérifier le chargement du fichier image officiel sur le domaine de production et intégrer les fichiers binaires du logo dans les ressources publiques si nécessaire.
- [ ] Vérifier le rendu réel des aperçus de partage sur WhatsApp, Facebook, LinkedIn et X.

## 2. Règles de la mutuelle
- [x] Formaliser les montants d’adhésion : 10 000 FCFA pour une personne et 15 000 FCFA pour deux personnes.
- [x] Formaliser les carences : 4 000 FCFA pour une personne et 8 000 FCFA pour deux personnes sur huit mois.
- [x] Documenter le remplacement en cas de décès pendant les carences, sans nouvelle adhésion et avec reprise du cycle à zéro.
- [x] Documenter les montants d’assistance selon l’ancienneté.
- [x] Formaliser la non-remboursabilité des droits et l’interdiction des doubles inscriptions.
- [x] Définir la visibilité des appels de reconstitution : chaque adhérent voit uniquement les appels qui le concernent ; le Bureau autorisé voit l’ensemble.
- [ ] Confirmer le délai exact d’accès au prêt : la dernière note mentionne « 98 mois ». Ne pas publier ni coder ce délai avant clarification.
- [ ] Confirmer le plafond et la progression du prêt à partir des règles validées par la mutuelle.

## 3. Comptes et espaces privés
- [ ] Vérifier les parcours de connexion, inscription, récupération et réinitialisation du mot de passe.
- [ ] Vérifier l’association d’un compte à un seul dossier adhérent.
- [ ] Vérifier que l’Espace Membre n’expose que le dossier du compte connecté.
- [ ] Vérifier que l’Espace Bureau est réservé aux rôles autorisés.
- [ ] Tester les accès sur téléphone, tablette et ordinateur.

## 4. Données, sécurité et documents
- [ ] Confirmer le projet Supabase de production avant toute intervention.
- [ ] Relire et appliquer les migrations validées sur la base cible.
- [ ] Vérifier les politiques RLS pour chaque table et chaque rôle.
- [ ] Mettre en place l’attribution explicite des appels de reconstitution aux adhérents éligibles.
- [ ] Garantir que les adhérents ne peuvent lire que leurs appels ; le Bureau autorisé conserve la vue complète.
- [ ] Vérifier le bucket privé des pièces décès et la durée des liens signés.
- [ ] Tester la règle anti-doublon côté serveur.

## 5. Paiements et opérations
- [ ] Vérifier la configuration Kkiapay de production.
- [ ] Tester la vérification serveur avant l’enregistrement d’un paiement.
- [ ] Vérifier le traitement des paiements d’adhésion, de carences, de reconstitution et de remboursement de prêt.
- [ ] Garantir l’absence d’enregistrement partiel lors d’un remplacement ou d’une validation de dossier.
- [ ] Tester les demandes, validations et remboursements de prêts.

## 6. Relances et reconstitutions
- [ ] Vérifier le calcul quotidien des retards de carences et de reconstitution.
- [ ] Programmer l’exécution quotidienne après validation de la configuration serveur.
- [ ] Préparer la liste de relances utilisable depuis l’Espace Bureau.
- [ ] Connecter un prestataire SMS ou WhatsApp Business uniquement après choix et configuration.
- [ ] Tester l’émission d’un appel de reconstitution, son attribution et son affichage différencié selon les droits.

## 7. Recette et mise en production
- [ ] Tester le parcours complet : adhésion, paiement, espace membre, prêt, dossier décès, validation Bureau et assistance.
- [ ] Tester les appels de reconstitution avec plusieurs comptes adhérents et un compte Bureau.
- [ ] Exécuter lint, tests et build.
- [ ] Vérifier le déploiement sur https://legarrot.ci et les aperçus de partage.
- [ ] Ouvrir les espaces privés après validation de la sécurité et des parcours réels.
