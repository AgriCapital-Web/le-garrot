import { describe, it, expect } from "vitest";
import { FORMULES, montantAssistance, issueDeces, situationCarences, date2eAdhesion, plafondPret, cleIdentite, tarifsPourEffectif, formulePourEffectif, carenceMensuelle, CARENCE_PAR_PERSONNE } from "./mutuelle";

const dateApres = (date: Date, jours: number) => new Date(date.getTime() + jours * 86400000);

describe("règles de la mutuelle", () => {
  it("adhésion : 11 000 FCFA pour le tuteur et une personne couverte", () => {
    expect(FORMULES.individuelle.montant).toBe(11000);
    expect(tarifsPourEffectif(2).montant).toBe(11000);
  });
  it("chaque personne couverte supplémentaire ajoute 5 000 FCFA", () => {
    expect(tarifsPourEffectif(3)).toMatchObject({ montant: 16000, carences: 48000, mensuel: 6000 });
    expect(tarifsPourEffectif(4)).toMatchObject({ montant: 21000, carences: 64000, mensuel: 8000 });
    expect(tarifsPourEffectif(5).montant).toBe(26000);
  });
  it("formule selon l’effectif total, avec famillePlus à partir de cinq personnes", () => {
    expect(formulePourEffectif(2)).toBe("individuelle");
    expect(formulePourEffectif(3)).toBe("duo");
    expect(formulePourEffectif(4)).toBe("famille");
    expect(formulePourEffectif(5)).toBe("famillePlus");
    expect(formulePourEffectif(6)).toBe("famillePlus");
    expect(tarifsPourEffectif(5)).toMatchObject({ montant: 26000, carences: 80000, mensuel: 10000 });
  });
  it("carence : 2 000 FCFA par personne et par échéance, pendant huit échéances", () => {
    expect(CARENCE_PAR_PERSONNE).toBe(2000);
    expect(FORMULES.individuelle.carences).toBe(32000);
    expect(carenceMensuelle("individuelle")).toBe(4000);
  });
  it("la première échéance arrive exactement à J+30", () => {
    const debut = new Date("2026-01-01T00:00:00Z");
    expect(situationCarences("individuelle", debut, 0, dateApres(debut, 29)).moisDus).toBe(0);
    expect(situationCarences("individuelle", debut, 0, dateApres(debut, 30)).moisDus).toBe(1);
  });
  it("le retard de carence est calculé sur les échéances de 30 jours", () => {
    const debut = new Date("2026-01-01T00:00:00Z");
    const s = situationCarences("individuelle", debut, 2000, dateApres(debut, 94));
    expect(s.moisDus).toBe(3);
    expect(s.moisPayes).toBe(1);
    expect(s.retardMois).toBe(2);
    expect(s.montantRetard).toBe(4000);
  });
  it("la carence se clôture après huit échéances payées et 240 jours", () => {
    const debut = new Date("2026-01-01T00:00:00Z");
    expect(situationCarences("individuelle", debut, 16000, dateApres(debut, 239)).terminees).toBe(false);
    expect(situationCarences("individuelle", debut, 16000, dateApres(debut, 240)).terminees).toBe(true);
  });
  it("2e adhésion une semaine après la 1re", () => {
    expect(date2eAdhesion(new Date(2026, 0, 1)).getDate()).toBe(8);
  });
  it("assistance selon l’ancienneté dans la mutuelle", () => {
    expect(montantAssistance(0.5)).toBe(0);
    expect(montantAssistance(5.5)).toBe(750000);
    expect(montantAssistance(7)).toBe(850000);
    expect(montantAssistance(10)).toBe(1000000);
  });
  it("décès pendant les carences → remplacement", () => {
    expect(issueDeces({ formule: "individuelle", carencesTerminees: false, aJour: true, ancienneteAns: 30 }).type).toBe("remplacement");
  });
  it("décès avec des reconstitutions impayées → aucune assistance", () => {
    expect(issueDeces({ formule: "individuelle", carencesTerminees: true, aJour: false, ancienneteAns: 10 })).toMatchObject({ type: "refus" });
  });
  it("décès après carences : la retenue tient compte des nouveaux droits", () => {
    const r = issueDeces({ formule: "individuelle", carencesTerminees: true, aJour: true, ancienneteAns: 10 });
    expect(r).toEqual({ type: "assistance", brut: 1000000, retenue: 21500, net: 978500 });
  });
  it("prêt indisponible avant huit mois", () => {
    expect(plafondPret(7)).toBe(0);
    expect(plafondPret(8)).toBeGreaterThan(0);
  });
  it("pas de double inscription : même identité", () => {
    expect(cleIdentite("Koffi", "Éric ", "2000-01-01")).toBe(cleIdentite("KOFFI", "eric", "2000-01-01"));
  });
});
