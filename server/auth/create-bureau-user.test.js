import { describe, expect, it } from "vitest";
import { normalizeBureauUsername, validateBureauAccountInput } from "./create-bureau-user.js";

const valid = {
  username: "jean.kouame",
  email: "jean.kouame@example.ci",
  roleId: "123e4567-e89b-12d3-a456-426614174000",
  firstName: "Jean",
  lastName: "Kouamé",
};

describe("création des comptes Bureau — validation", () => {
  it("normalise les accents, majuscules et espaces du nom d’utilisateur", () => {
    expect(normalizeBureauUsername("  Jean   Kouamé  ")).toBe("jean.kouame");
  });
  it("accepte un dossier complet valide", () => {
    expect(validateBureauAccountInput(valid)).toBe("");
  });
  it("explique précisément un nom d’utilisateur invalide", () => {
    expect(validateBureauAccountInput({ ...valid, username: "ab" })).toMatch(/Nom d’utilisateur invalide/);
  });
  it("rejette un e-mail mal formé", () => {
    expect(validateBureauAccountInput({ ...valid, email: "jean@" })).toMatch(/Adresse e-mail invalide/);
  });
  it("rejette un rôle qui n’est pas un identifiant UUID", () => {
    expect(validateBureauAccountInput({ ...valid, roleId: "responsable_communication" })).toMatch(/Rôle invalide/);
  });
  it("rejette les noms trop courts", () => {
    expect(validateBureauAccountInput({ ...valid, firstName: "J" })).toMatch(/Prénom invalide/);
  });
});
