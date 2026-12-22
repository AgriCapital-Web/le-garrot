import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { genererFicheAdhesionPdf } from "../src/lib/adhesionPdfTemplate";

assert.ok(existsSync(resolve(process.cwd(), "public/Fiche_Adhesion_Modele_Vierge.pdf")), "Le modèle vierge doit être présent dans public.");
assert.equal(existsSync(resolve(process.cwd(), "public/Fiche_Adhesion_GAR-00003 (1).pdf")), false, "L'ancien dossier rempli ne doit plus être publié.");
assert.equal(existsSync(resolve(process.cwd(), "docs/reference/Fiche_Adhesion_GAR-00003.pdf")), false, "L'ancien dossier rempli ne doit pas rester dans le dépôt public.");

const nativeFetch = globalThis.fetch;
globalThis.fetch = async (input: RequestInfo | URL) => {
  const path = String(input).replace(/^\/+/, "");
  try {
    const bytes = await readFile(resolve(process.cwd(), "public", path));
    return new Response(bytes, { status: 200 });
  } catch {
    return new Response("Not found", { status: 404 });
  }
};

const signatureSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="140"><path d="M20 95 C90 15 110 130 185 62 S300 20 350 78 S470 25 575 82" fill="none" stroke="#1b2a9b" stroke-width="8" stroke-linecap="round"/></svg>`;
const signaturePng = await sharp(Buffer.from(signatureSvg)).png().toBuffer();
assert.ok(signaturePng.length > 1000, "La signature de test doit être correctement produite.");
const signatureDataUrl = "data:image/png;base64," + signaturePng.toString("base64");

const makeData = (members: number) => ({
  numero: "GAR-TEST-001",
  signatureDataUrl,
  formule: "Adhésion test",
  statut: "en_attente" as const,
  dateDemande: "16 décembre 2026",
  tuteur: {
    nom: "KOFFI",
    prenoms: "Inocent",
    adresse: "Daloa",
    email: "test@example.ci",
    whatsapp: "+225 0700000000",
    secondaire: "+225 0500000000",
    typePiece: "cni",
    numeroPiece: "CI-TEST-001",
    departement: "Haut-Sassandra",
  },
  membres: Array.from({ length: members }, (_, index) => ({
    nomComplet: "Personne test " + (index + 1),
    typePiece: "cni",
    numeroPiece: "CI-MEM-" + (index + 1),
  })),
  ayantDroit: {
    nomComplet: "KOFFI Inocent",
    filiation: "Époux",
    adresse: "Daloa",
    whatsapp: "+225 0700000000",
    secondaire: "+225 0500000000",
  },
});

try {
  const pendingBlob = await genererFicheAdhesionPdf(makeData(1), false);
  const pendingBytes = new Uint8Array(await pendingBlob.arrayBuffer());
  assert.equal(String.fromCharCode(...pendingBytes.slice(0, 5)), "%PDF-", "Le fichier produit doit être un vrai PDF.");
  assert.ok(pendingBytes.length > 300_000, "Le modèle graphique original doit rester intégré au PDF.");
  const pendingPdf = await PDFDocument.load(pendingBytes);
  assert.equal(pendingPdf.getPageCount(), 1, "Une fiche simple doit tenir sur une page.");
  await writeFile("/tmp/garrot-pdf-pending-test.pdf", pendingBytes);

  // Une photo/signature mal formée ne doit jamais bloquer la création du PDF.
  const brokenImage = "data:image/png;base64,not-a-valid-image";
  const resilientBlob = await genererFicheAdhesionPdf({
    ...makeData(1),
    photoDataUrl: brokenImage,
    signatureDataUrl: brokenImage,
  }, false);
  const resilientPdf = await PDFDocument.load(new Uint8Array(await resilientBlob.arrayBuffer()));
  assert.equal(resilientPdf.getPageCount(), 1, "Une image source illisible ne doit pas bloquer le PDF.");

  const officialBlob = await genererFicheAdhesionPdf(makeData(6), true);
  const officialBytes = new Uint8Array(await officialBlob.arrayBuffer());
  const officialPdf = await PDFDocument.load(officialBytes);
  assert.equal(officialPdf.getPageCount(), 2, "Les personnes supplémentaires doivent être placées sur une annexe.");
  assert.ok(officialBytes.length > pendingBytes.length, "L'annexe doit être incluse dans le fichier final.");
  await writeFile("/tmp/garrot-pdf-official-test.pdf", officialBytes);

  console.log("ADHESION_PDF_TEMPLATE_TEST_OK — original background preserved", {
    pendingPages: pendingPdf.getPageCount(),
    officialPages: officialPdf.getPageCount(),
    pendingBytes: pendingBytes.length,
    officialBytes: officialBytes.length,
  });
} finally {
  globalThis.fetch = nativeFetch;
}
