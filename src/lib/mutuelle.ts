/** Règles de la Mutuelle d'Assistance LE GARROT — source unique de vérité. */
export const FORMULES = {
  individuelle: { label: "Tuteur + 1 personne", personnes: 2, montant: 11000, carences: 32000, description: "Tuteur et une personne couverte" },
  duo: { label: "Tuteur + 2 personnes", personnes: 3, montant: 16000, carences: 48000, description: "Tuteur et deux personnes couvertes" },
  famille: { label: "Tuteur + 3 personnes", personnes: 4, montant: 21000, carences: 64000, description: "Tuteur et trois personnes couvertes" },
  famillePlus: { label: "Tuteur + 4 personnes et plus", personnes: 5, montant: 26000, carences: 80000, description: "Tarif ajusté au nombre de personnes couvertes" },
} as const;
export type Formule = keyof typeof FORMULES;
export const CARENCE_MOIS = 8;
export const CARENCE_ECHEANCE_JOURS = 30;
export const CARENCE_PAR_PERSONNE = 2000;
export const RECONSTITUTION_PAR_PERSONNE = 2000;
export const DELAI_2E_ADHESION_JOURS = 7;
export const CONTACTS = ["+225 05 02 02 28 05", "+225 07 09 25 30 90"];
export const WHATSAPP = "2250502022805";
export const PRET = { min: 50000, maxBase: 50000, parAnnee: 50000, plafond: 500000 };
export const formatFCFA = (n: number) => `${new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\u202f|\u00a0/g, " ")} FCFA`;
export function tarifsPourEffectif(effectif: number) {
  const n = Math.max(1, Math.floor(Number(effectif) || 1));
  const personnesCouvertes = Math.max(0, n - 1);
  return {
    effectif: n,
    montant: 6000 + personnesCouvertes * 5000,
    carences: n * CARENCE_PAR_PERSONNE * CARENCE_MOIS,
    mensuel: n * CARENCE_PAR_PERSONNE,
  };
}
export const formulePourEffectif = (effectif: number): Formule => effectif <= 2 ? "individuelle" : effectif === 3 ? "duo" : effectif === 4 ? "famille" : "famillePlus";
export const carenceMensuelle = (f: Formule, effectif?: number) => tarifsPourEffectif(effectif ?? FORMULES[f].personnes).mensuel;
const JOUR = 86400000;
export const moisEntre = (a: Date, b: Date) => Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0));
export const date2eAdhesion = (premiere: Date) => new Date(premiere.getTime() + DELAI_2E_ADHESION_JOURS * JOUR);
export const ageAns = (naissance: Date, le: Date) => (le.getTime() - naissance.getTime()) / (365.25 * JOUR);
export function montantAssistance(ancienneteAns: number) {
  if (ancienneteAns < 0.75) return 0;
  if (ancienneteAns < 6) return 750000;
  if (ancienneteAns < 10) return 850000;
  return 1000000;
}
export const droitsRemplacant = (f: Formule, effectif?: number) => {
  const t = tarifsPourEffectif(effectif ?? FORMULES[f].personnes);
  return (t.montant + t.carences) / t.effectif;
};
export function situationCarences(_f: Formule, debut: Date, totalPaye: number, le = new Date(), _effectif?: number) {
  const montantEcheance = CARENCE_PAR_PERSONNE;
  const joursEcoules = Math.max(0, Math.floor((le.getTime() - debut.getTime()) / JOUR));
  const ancienneteMois = Math.floor(joursEcoules / CARENCE_ECHEANCE_JOURS);
  const moisPayes = Math.min(CARENCE_MOIS, Math.floor(totalPaye / montantEcheance + 1e-9));
  const moisDus = Math.min(CARENCE_MOIS, Math.floor(joursEcoules / CARENCE_ECHEANCE_JOURS));
  const retardMois = Math.max(0, moisDus - moisPayes);
  return {
    moisPayes, moisDus, ancienneteMois, retardMois,
    terminees: moisPayes >= CARENCE_MOIS && joursEcoules >= CARENCE_MOIS * CARENCE_ECHEANCE_JOURS,
    montantRetard: retardMois * montantEcheance,
  };
}
export type IssueDeces = { type: "assistance"; brut: number; retenue: number; net: number } | { type: "remplacement"; raison: string } | { type: "refus"; raison: string };
export function issueDeces(p: { formule: Formule; carencesTerminees: boolean; aJour: boolean; ancienneteAns: number; effectif?: number }): IssueDeces {
  if (!p.carencesTerminees) return { type: "remplacement", raison: "Décès pendant les carences : le membre est remplacé, sans nouvelle adhésion, carences remises à zéro." };
  if (!p.aJour) return { type: "refus", raison: "Le membre n'est pas à jour de ses cotisations (adhésion, carences, reconstitution)." };
  const brut = montantAssistance(p.ancienneteAns);
  if (brut === 0) return { type: "refus", raison: "Le défunt avait moins de 9 mois." };
  const retenue = droitsRemplacant(p.formule, p.effectif);
  return { type: "assistance", brut, retenue, net: brut - retenue };
}
export function plafondPret(moisAnciennete: number) {
  if (moisAnciennete < CARENCE_MOIS) return 0;
  const annees = Math.floor((moisAnciennete - CARENCE_MOIS) / 12);
  return Math.min(PRET.plafond, PRET.maxBase + annees * PRET.parAnnee);
}
export const cleIdentite = (nom: string, prenoms: string, naissance: string) =>
  [nom, prenoms, naissance].map((s) => s.trim()).join("|").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
export const lienWhatsApp = (tel: string, texte: string) => `https://wa.me/${tel.replace(/\D/g, "").replace(/^0/, "225")}?text=${encodeURIComponent(texte)}`;
export const lienSMS = (tel: string, texte: string) => `sms:${tel.replace(/\s/g, "")}?body=${encodeURIComponent(texte)}`;
