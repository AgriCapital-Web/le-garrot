import { describe, expect, it } from "vitest";
import { DEPARTEMENTS_CI } from "./departements-ci";
import { REGIONS_MEMBRES, zoneAdhesion } from "./regions-ci";

describe("répartition territoriale des adhésions LE GARROT", () => {
  it("présente les 31 régions, les 2 districts autonomes et la diaspora", () => {
    expect(REGIONS_MEMBRES).toHaveLength(34);
    expect(REGIONS_MEMBRES).toContain("DISTRICT AUTONOME D'ABIDJAN");
    expect(REGIONS_MEMBRES).toContain("DISTRICT AUTONOME DE YAMOUSSOUKRO");
    expect(REGIONS_MEMBRES).toContain("DIASPORA");
  });
  it("rattache chaque département du formulaire à une zone", () => {
    expect(DEPARTEMENTS_CI.filter((departement) => !zoneAdhesion("ci", departement))).toEqual([]);
  });
  it("classe correctement Abidjan et la diaspora", () => {
    expect(zoneAdhesion("ci", "Abidjan")).toBe("DISTRICT AUTONOME D'ABIDJAN");
    expect(zoneAdhesion("diaspora", "France")).toBe("DIASPORA");
  });
});
