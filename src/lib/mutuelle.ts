export const FORMULES = {
  individuelle: { label: "Individuelle", montant: 10000, description: "Pour un adhérent seul" },
  duo: { label: "Duo", montant: 15000, description: "Pour un adhérent et son conjoint" },
} as const;
export type Formule = keyof typeof FORMULES;

export const ASSISTANCE_DECES = { min: 750000, max: 1000000 };

export const CONTACTS = ["+225 05 02 02 28 05", "+225 07 09 25 30 90"];

export const formatFCFA = (n: number) =>
  `${new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\u202f|\u00a0/g, " ")} FCFA`;

/** Prêt scolaire sans usure : 0 % d'intérêt, le total remboursé égale le montant emprunté. */
export function echeancierPret(montant: number, mois: number) {
  if (!(montant > 0) || !(mois >= 1)) return { mensualite: 0, total: 0, lignes: [] as number[] };
  const n = Math.floor(mois);
  const base = Math.floor(montant / n);
  const lignes = Array.from({ length: n }, (_, i) => (i === n - 1 ? montant - base * (n - 1) : base));
  return { mensualite: base, total: lignes.reduce((a, b) => a + b, 0), lignes };
}
