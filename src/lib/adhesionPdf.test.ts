// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { genererFicheAdhesionPdf, type FicheAdhesion } from "./adhesionPdf";

const templateBytes = readFileSync("public/fiche-adhesion-template.pdf");
const fontBytes = readFileSync("src/assets/texgyrechorus-mediumitalic.otf");
const tinyPng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/sJ8AAAAASUVORK5CYII=";
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

const dossier = (count: number): FicheAdhesion => ({
  numero: "GAR-TEST-2026-001",
  formule: "AdhÃ©sion familiale",
  statut: "valide",
  dateDemande: "16/12/2026",
  tuteur: {
    nom: "KOFFI", prenoms: "Inocent", adresse: "Daloa, CÃ´te dâ€™Ivoire",
    email: "test@example.com", whatsapp: "+225 07 00 00 00 00",
    secondaire: "+225 05 00 00 00 00", typePiece: "CNI", numeroPiece: "CI-TEST-001",
    departement: "Haut-Sassandra", paysResidence: "CÃ´te dâ€™Ivoire",
  },
  membres: Array.from({ length: count }, (_, index) => ({
    nomComplet: `Membre ${index + 1}`, typePiece: "CNI", numeroPiece: `CI-MEM-${index + 1}`,
    verifyUrl: `/verify/test-${index + 1}`,
  })),
  ayantDroit: {
    nomComplet: "Ayant droit test", filiation: "Conjoint", adresse: "Daloa",
    whatsapp: "+225 07 00 00 00 01", secondaire: "+225 05 00 00 00 01",
  },
});

describe("genere¶»§q«^