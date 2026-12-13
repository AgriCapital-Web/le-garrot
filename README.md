# LE GARROT — Mutuelle d’assistance

Site officiel : **https://legarrot.ci**

LE GARROT est une mutuelle d’assistance fondée sur la solidarité entre adhérents. Elle organise une assistance financière en cas de décès, un dispositif de prêt selon l’ancienneté des membres et des activités destinées à renforcer les liens entre les familles adhérentes.

## Présentation

Le site présente la mutuelle, ses conditions d’adhésion, ses prestations et ses règles de fonctionnement. Il comprend également des espaces privés destinés aux adhérents et aux responsables de la mutuelle.

### Espaces de la plateforme

- **Site public** : présentation de LE GARROT, informations sur les prestations, adhésion, simulateur et contact.
- **Espace Membre** : consultation du dossier personnel, des cotisations, des paiements, des prêts, des dossiers décès et des appels de reconstitution qui concernent l’adhérent connecté.
- **Espace Bureau** : suivi global des adhésions, paiements, dossiers, prêts, reconstitutions et relances. Cet espace est réservé aux personnes disposant du rôle autorisé.

Un adhérent ne doit jamais accéder aux données personnelles ou aux appels de reconstitution d’un autre adhérent. Le Bureau conserve une vue complète des opérations.

## Règles essentielles de la mutuelle

### Adhésion

- 10 000 FCFA pour une personne.
- 15 000 FCFA pour deux personnes.
- Dans le cadre d’une adhésion individuelle, la deuxième adhésion intervient une semaine après la première.
- Une même personne ne peut être inscrite qu’une seule fois à la mutuelle.

### Carences

- 4 000 FCFA pour une personne sur huit mois.
- 8 000 FCFA pour deux personnes sur huit mois.
- Les droits versés au titre de l’adhésion, des carences et de la reconstitution ne sont pas remboursables.

### Décès pendant les carences

Lorsqu’un décès survient pendant la période de carence, le membre concerné est remplacé par une autre personne. Aucune nouvelle adhésion n’est exigée pour ce remplacement. Le cycle de carences du remplaçant reprend à zéro et doit être accompli avant toute assistance.

### Assistance financière en cas de décès

Pour un membre ayant terminé ses carences et étant à jour de ses droits, le montant de l’assistance dépend de son ancienneté dans la mutuelle :

| Ancienneté | Assistance |
| --- | ---: |
| De 9 mois à 5 ans | 750 000 FCFA |
| De 6 à 9 ans | 850 000 FCFA |
| À partir de 10 ans | 1 000 000 FCFA |

Lorsque l’assistance est due en fin de carences, les droits d’adhésion et de carences du remplaçant sont déduits du montant versé. Le remplaçant accomplit ensuite un nouveau cycle de huit mois de carences.

### Appels de reconstitution

Après les huit mois de carences, lorsqu’un décès entraîne une reconstitution, les adhérents tuteurs concernés et à jour reçoivent un appel précisant le montant à reconstituer.

Chaque adhérent consulte uniquement les appels qui lui sont destinés dans son Espace Membre. Le Bureau dispose de la liste complète et du suivi global.

### Prêt et vie de la mutuelle

- Le dispositif de prêt prévoit des montants évolutifs selon l’ancienneté, de 50 000 FCFA jusqu’au plafond prévu par les règles de la mutuelle.
- La mutuelle organise un Arbre de Noël tournant avec une distribution de jouets aux enfants des adhérents tuteurs.
- Une sortie détente ou un dîner gala est organisé pour les membres.

Le délai exact d’accès au prêt et les modalités détaillées doivent être confirmés dans les règles internes avant leur affichage comme conditions définitives.

## Principes de gestion

- Une seule inscription par personne, contrôlée côté serveur.
- Les données d’un adhérent sont accessibles uniquement à son compte et aux personnes du Bureau autorisées.
- Les pièces justificatives des dossiers décès sont conservées dans un espace privé.
- Un paiement n’est confirmé qu’après vérification de la transaction par le serveur auprès du prestataire de paiement.
- Les appels de reconstitution sont attribués aux seuls adhérents concernés ; les droits d’accès doivent être contrôlés côté base de données, et pas uniquement dans l’interface.

## Architecture technique

- **Frontend** : React, TypeScript, Vite.
- **Interface** : Tailwind CSS et composants UI.
- **Données et authentification** : Supabase.
- **Gestion des données côté interface** : TanStack Query.
- **Paiements** : Kkiapay, avec vérification serveur.
- **Tests** : Vitest.
- **Contrôle qualité** : ESLint et GitHub Actions.

L’intégration technique est présente dans le dépôt. La configuration de la base de production, l’application des migrations et la validation des parcours réels constituent une étape distincte avant toute ouverture complète des espaces privés.

## Installation locale

Prérequis : Bun ou Node.js récent.

```bash
git clone https://github.com/AgriCapital-Web/le-garrot.git
cd le-garrot
bun install
bun run dev
```

Commandes de contrôle :

```bash
bun run lint
bun run test
bun run build
```

## Développement et règles de contribution

- La branche de référence est `main`.
- Conserver une seule branche de travail et privilégier des commits cohérents.
- Centraliser les règles métier dans `src/lib/mutuelle.ts` et maintenir les tests associés.
- Ne jamais introduire de données fictives dans les espaces réels.
- Ne pas contourner les règles d’accès de la base de données par un simple filtrage visuel.
- Ne jamais enregistrer un paiement comme reçu sans vérification serveur.
- Ne pas modifier la base de production ni appliquer de migration sans validation explicite de la configuration cible.
- Consulter `AGENTS.md` avant toute modification technique.

## Identité et domaine

- Nom : **Mutuelle d’Assistance LE GARROT**
- Domaine officiel : **https://legarrot.ci**
- Le logo officiel LE GARROT est la référence unique pour l’en-tête, le favicon et les aperçus de partage.
- Les anciens liens de prévisualisation et de développement ne doivent pas être présentés comme le site officiel.
