import { describe, it, expect } from "vitest";
import { FORMULES, montantAssistance, issueDeces, situationCarences, date2eAdhesion, plafondPret, cleIdentite, tarifsPourEffectif, carenceMensuelle } from "./mutuelle";

describe("règles de la mutuelle", () => {
  it("adhésion : 10 000 pour 1 personne, 15 000 pour 2", () => {
    expect(FORMULES.individuelle.montant).toBe(10000);
    expect(FORMULES.duo.montant).toBe(15000);
  });
  it("tarification familiale : le tuteur est compté dans l’effectif", () => {
    expect(tarifsPourEffectif(2)).toMatchObject({ montant: 15000, carences: 8000, mensuel: 1000 });
    expect(tarifsPourEffectif(3)).toMatchObject({ montant: 20000, carences: 12000, mensuel: 1500 });
    expect(tarifsPourEffectif(4)).toMatchObject({ montant: 25000, carences: 16000, mensuel: 2000 });
    expect(carenceMensuelle("famille", 4)).toBe(2000);
  });
  it("carences : 8 000 pour 2 personnes sur 8 mois", () => {
    expect(FORMULES.duo.carences).toBe(8000);
    const s = situationCarences("duo", new Date(2026, 0, 1), 8000, new Date(2026, 9, 1));
    expect(s.terminees).toBe(true);
  });
  it("retard de carences calculé en mois", () => {
    const s = situationCarences("duo", new Date(2026, 0, 1), 2000, new Date(2026, 3, 5));
    expect(s.retardMois).toBe(2);
    expect(s.montantRetard).toBe(2000);
  });
  it("2e adhésion une semaine après la 1re", () => {
    expect(date2eAdhesion(new Date(2026, 0, 1)).getDate()).toBe(8);
  });
  it("les 8 mois de carences doivent être observés même si payés en avance", () => {
    expect(situationCarences("duo", new Date(2026, 0, 1), 8000, new Date(2026, 7, 1)).terminees).toBe(false);
    expect(situationCarences("duo", new Date(2026, 0, 1), 8000, new Date(2026, 8, 1)).terminees).toBe(true);
  });
  it("la deuxième personne ne doit rien avant son inscription à J+7", () => {
    expect(situationCarences("individuelle", new Date(2026, 0, 8), 0, new Date(2026, 0, 1)).montantRetard).toBe(0);
  });
  it("assistance selon l’ancienneté dans la mutuelle", () => {
    expect(montantAssistance(0.5)).toBe(0);
    expect(montantAssistance(5.5)).toBe(750000);
    expect(montantAssistance(7)).toBe(850000);
    expect(montantAssistance(10)).toBe(1000000);
  });
  it("décès pendant les carences → remplacement", () => {
    expect(issueDeces({ formule: "duo", carencesTerminees: false, aJour: true, ancienneteAns: 30 }).type).toBe("remplacement");
  });
  it("décès après carences : on retire adhésion et carences du remplaçant", () => {
    const r = issueDeces({ formule: "individuelle", carencesTerminees: true, aJour: true, ancienneteAns: 10 });
    expect(r).toEqual({ type: "assistance", brut: 1000000, retenue: 14000, net: 986000 });
  });
  it("prêt indisponible avant 8 mois", () => {
    expect(plafondPret(7)).toBe(0);
    expect(plafondPret(8)).toBeGreaterThan(0);
  });
  it("pas de double inscription : même identité", () => {
    expect(cleIdentite("Koffi", "Éric ", "2000-01-01")).toBe(cleIdentite("KOFFI", "eric", "2000-01-01"));
  });
});
