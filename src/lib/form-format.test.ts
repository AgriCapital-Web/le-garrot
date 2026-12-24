import { describe, expect, it } from "vitest";
import { estChampNomPrenom, majuscules, nomPrenomSansAccent, premiereLettreMajuscule } from "./form-format";

describe("normalisation globale des noms et prénoms", () => {
  it("convertit les minuscules en majuscules sans accents", () => {
    expect(nomPrenomSansAccent("Élodie kouassi")).toBe("ELODIE KOUASSI");
    expect(majuscules("Kouamé")).toBe("KOUAME");
  });
  it("préserve les espaces, traits d’union et apostrophes", () => {
    expect(nomPrenomSansAccent(" Jean-Pierre N’Guessan ")).toBe(" JEAN-PIERRE N’GUESSAN ");
  });
  it("reconnaît les champs nom et prénom courants", () => {
    expect(estChampNomPrenom(["first_name"])).toBe(true);
    expect(estChampNomPrenom(["Prénom(s) *"])).toBe(true);
    expect(estChampNomPrenom(["Nom du membre"])).toBe(true);
    expect(estChampNomPrenom(["Nom de l’adhérent"])).toBe(true);
    expect(estChampNomPrenom(["full_name"])).toBe(true);
    expect(estChampNomPrenom(["Nom"])).toBe(true);
  });
  it("ne touche pas aux identifiants, e-mails et noms d’organisations", () => {
    expect(estChampNomPrenom(["username", "Nom d’utilisateur"])).toBe(false);
    expect(estChampNomPrenom(["email", "Adresse e-mail"])).toBe(false);
    expect(estChampNomPrenom(["company_name", "Nom de l’entreprise"])).toBe(false);
  });
  it("capitalise seulement la première lettre de l’adresse", () => {
    expect(premiereLettreMajuscule("  cocody angRé")).toBe("  Cocody angRé");
  });
  it("préserve une adresse vide", () => {
    expect(premiereLettreMajuscule("")).toBe("");
  });
});
