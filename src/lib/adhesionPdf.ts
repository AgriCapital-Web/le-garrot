import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import handwritingFontUrl from "@/assets/texgyrechorus-mediumitalic.otf?url";
import { QRCodeSVG } from "qrcode.react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

export type FicheAdhesion = {
  numero: string;
  formule: string;
  statut: "en_attente" | "valide" | "refuse";
  dateDemande: string;
  tuteur: { nom: string; prenoms: string; adresse: string; email?: string; whatsapp: string; secondaire?: string; typePiece?: string; numeroPiece?: string; departement?: string; paysResidence?: string };
  membres: Array<{ nomComplet: string; typePiece?: string; numeroPiece?: string; verifyUrl?: string }>;
  ayantDroit: { nomComplet: string; filiation?: string; adresse: string; whatsapp: string; secondaire?: string; email?: string };
};

const COULEUR_ECRITURE = rgb(0.12, 0.19, 0.34);
const BLANC = rgb(1, 1, 1);
const PAGE_H = 841.89;

const valeur = (value: unknown) => {
  const text = String(value ?? "").trim();
  return text || "Non renseignÃ©";
};


function dateLongue(value: string): string {
  const raw = String(value || "").trim();
  const frenchParts = raw.split("/");
  const isoParts = raw.slice(0, 10).split("-");
  let date: Date;
  if (frenchParts.length === 3 && frenchParts[2].length === 4) {
    date = new Date(Number(frenchParts[2]), Number(frenchParts[1]) - 1, Number(frenchParts[0]));
  } e¶»§q«^