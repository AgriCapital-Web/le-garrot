import { describe, expect, it } from "vitest";
import { majuscules, premiereLettreMajuscule } from "./form-format";

describe("formatage des champs d’adhésion", () => {
  it("met les noms et prénoms en majuscules, accents compris", () => {
    expect(majuscules("Élodie kouassi")).toBe("ÉLODIE KOUASSI");
  });
  it("capitalise seulement la première lettre de l’adresse", () => {
    expect(premiereLettreMajuscule("  cocody angRé")).toBe("  Cocody angRé");
  });
  it("préserve une adresse vide", () => {
    expect(premiereLettreMajuscule("")).toBe("");
  });
});
