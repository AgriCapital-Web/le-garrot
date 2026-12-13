/** Règles de la Mutuelle d'Assistance LE GARROT — source unique de vérité. */
export const FORMULES = {
  individuelle: { label: "1 personne", personnes: 1, montant: 10000, carences: 4000, description: "Adhésion pour une personne" },
  duo: { label: "2 personnes", personnes: 2, montant: 15000, carences: 8000, description: "Adhésion pour deux personnes" },
} as const;
export type Formule = keyof typeof FORMULES;

export const CARENCE_MOIS = 8;
export const DELAI_2E_ADHESION_JOURS = 7;
export const CONTACTS = ["+225 05 02 02 28 05", "+225 07 09 25 30 90"];
export const WHATSAPP = "2250502022805";
export const PRET = { min: 50000, maxBase: 50000, parAnnee: 50000, plafond: 500000 };

export const formatFCFA = (n: number) =>
  `${new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\u202f|\u00a0/g, " ")} FCFA`;

export const carenceMensuelle = (f: Formule) => FORMULES[f].carences / CARENCE_MOIS;

const JOUR = 86400000;
export const moisEntre = (a: Date, b: Date) =>
  Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0));

/** Date à partir de laquelle la 2e personne peut être inscrite. */
export const date2eAdhesion = (premiere: Date) => new Date(premiere.getTime() + DELAI_2E_ADHESION_JOURS * JOUR);

/** Âge en années décimales au jour du décès. */
export const ageAns = (naissance: Date, le: Date) => (le.getTime() - naissance.getTime()) / (365.25 * JOUR);

/** Montant brut de l'assistance selon l'ancienneté du membre dans la mutuelle ; 0 avant 9 mois. */
export function montantAssistance(ancienneteAns: number) {
  if (ancienneteAns < 0.75) return 0;
  if (ancienneteAns < 6) return 750000;
  if (ancienneteAns < 10) return 850000;
  return 1000000;
}

/** Droits retenus pour le remplaçant : part d'adhésion + part de carences d'une personne. */
export const droitsRemplacant = (f: Formule) => (FORMULES[f].montant + FORMULES[f].carences) / FORMULES[f].personnes;

/** Situation des carences : nombre de mois payés vs dus. */
export function situationCarences(f: Formule, debut: Date, totalPaye: number, le = new Date()) {
  const mens = carenceMensuelle(f);
  const moisPayes = Math.min(CARENCE_MOIS, Math.floor(totalPaye / mens + 1e-9));
  const ancienneteMois = moisEntre(debut, le);
  const moisDus = debut > le ? 0 : Math.min(CARENCE_MOIS, ancienneteMois + 1);
  return { moisPayes, moisDus, ancienneteMois, retardMois: Math.max(0, moisDus - moisPayes), terminees: moisPayes >= CARENCE_MOIS && ancienneteMois >= CARENCE_MOIS, montantRetard: Math.max(0, moisDus - moisPayes) * mens };
}

export type IssueDeces =
  | { type: "assistance"; brut: number; retenue: number; net: number }
  | { type: "remplacement"; raison: string }
  | { type: "refus"; raison: string };

/** Décide l'issue d'un décès : pendant les carences → remplacement ; après, à jour → assistance nette. */
export function issueDeces(p: { formule: Formule; carencesTerminees: boolean; aJour: boolean; ancienneteAns: number }): IssueDeces {
  if (!p.carencesTerminees) return { type: "remplacement", raison: "Décès pendant les carences : le membre est remplacé, sans nouvelle adhésion, carences remises à zéro." };
  if (!p.aJour) return { type: "refus", raison: "Le membre n'est pas à jour de ses cotisations (adhésion, carences, reconstitution)." };
  const brut = montantAssistance(p.ancienneteAns);
  if (brut === 0) return { type: "refus", raison: "Le défunt avait moins de 9 mois." };
  const retenue = droitsRemplacant(p.formule);
  return { type: "assistance", brut, retenue, net: brut - retenue };
}

/** Plafond de prêt : rien avant la fin des carences, puis croît avec l'ancienneté. */
export function plafondPret(moisAnciennete: number) {
  if (moisAnciennete < CARENCE_MOIS) return 0;
  const annees = Math.floor((moisAnciennete - CARENCE_MOIS) / 12);
  return Math.min(PRET.plafond, PRET.maxBase + annees * PRET.parAnnee);
}

/** Prêt sans intérêt : le total remboursé égale le montant emprunté. */
export function echeancierPret(montant: number, mois: number) {
  if (!(montant > 0) || !(mois >= 1)) return { mensualite: 0, total: 0, lignes: [] as number[] };
  const n = Math.floor(mois);
  const base = Math.floor(montant / n);
  const lignes = Array.from({ length: n }, (_, i) => (i === n - 1 ? montant - base * (n - 1) : base));
  return { mensualite: base, total: lignes.reduce((a, b) => a + b, 0), lignes };
}

/** Clé d'identité pour interdire la double inscription. */
export const cleIdentite = (nom: string, prenoms: string, naissance: string) =>
  [nom, prenoms, naissance].map((s) => s.trim()).join("|").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

export const lienWhatsApp = (tel: string, texte: string) =>
  `https://wa.me/${tel.replace(/\D/g, "").replace(/^0/, "225")}?text=${encodeURIComponent(texte)}`;
export const lienSMS = (tel: string, texte: string) => `sms:${tel.replace(/\s/g, "")}?body=${encodeURIComponent(texte)}`;
