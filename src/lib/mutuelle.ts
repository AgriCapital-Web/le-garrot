/** Règles de la Mutuelle d'Assistance LE GARROT — source unique de vérité. */
export const FORMULES = {
  individuelle: { label: "1 personne", personnes: 1, montant: 10000, carences: 4000, description: "Adhésion pour une personne" },
  duo: { label: "2 personnes", personnes: 2, montant: 15000, carences: 8000, description: "Adhésion pour deux personnes" },
  famille: { label: "3 personnes et plus", personnes: 3, montant: 20000, carences: 12000, description: "Adhésion familiale, tarif ajusté à l'effectif" },
} as const;
export type Formule = keyof typeof FORMULES;
export const CARENCE_MOIS = 8;
export const DELAI_2E_ADHESION_JOURS = 7;
export const CONTACTS = ["+225 05 02 02 28 05", "+225 07 09 25 30 90"];
export const WHATSAPP = "2250502022805";
export const PRET = { min: 50000, maxBase: 50000, parAnnee: 50000, plafond: 500000 };
export const formatFCFA = (n: number) => `${new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\u202f|\u00a0/g, " ")} FCFA`;
export function tarifsPourEffectif(effectif: number) {
  const n = Math.max(1, Math.floor(Number(effectif) || 1));
  return { effectif: n, montant: n === 1 ? 10000 : 15000 + Math.max(0, n - 2) * 5000, carences: n * 4000, mensuel: n * 500 };
}
export const formulePourEffectif = (effectif: number): Formule => effectif <= 1 ? "individuelle" : effectif === 2 ? "duo" : "famille";
export const carenceMensuelle = (f: Formule, effectif?: number) => tarifsPourEffectif(effectif ?? FORMULES[f].personnes).carences / CARENCE_MOIS;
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
export function situationCarences(f: Formule, debut: Date, totalPaye: number, le = new Date(), effectif?: number) {
  const mens = carenceMensuelle(f, effectif);
  const moisPayes = Math.min(CARENCE_MOIS, Math.floor(totalPaye / mens + 1e-9));
  const ancienneteMois = moisEntre(debut, le);
  const moisDus = debut > le ? 0 : Math.min(CARENCE_MOIS, ancienneteMois + 1);
  return { moisPayes, moisDus, ancienneteMois, retardMois: Math.max(0, moisDus - moisPayes), terminees: moisPayes >= CARENCE_MOIS && ancienneteMois >= CARENCE_MOIS, montantRetard: Math.max(0, moisDus - moisPayes) * mens };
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
