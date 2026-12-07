import { describe, it, expect } from "vitest";
import { FORMULES, echeancierPret } from "./mutuelle";

describe("règles de la mutuelle", () => {
  it("droit d'adhésion : 10 000 individuelle, 15 000 duo", () => {
    expect(FORMULES.individuelle.montant).toBe(10000);
    expect(FORMULES.duo.montant).toBe(15000);
  });
  it("prêt scolaire à 0 % : on rembourse exactement le montant emprunté", () => {
    const e = echeancierPret(100000, 3);
    expect(e.total).toBe(100000);
    expect(e.lignes).toEqual([33333, 33333, 33334]);
  });
});
