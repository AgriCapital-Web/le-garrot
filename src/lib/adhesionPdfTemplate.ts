import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { GARROT_OFFICIAL_ASSETS } from "@/lib/garrot-official-assets";
import adhesionTemplateUrl from "@/assets/Fiche_Adhesion_Modele_Vierge.pdf?url";

export type FicheAdhesion = {
  numero: string;
  formule: string;
  statut: "en_attente" | "valide" | "refuse";
  dateDemande: string;
  photoDataUrl?: string;
  signatureDataUrl?: string;
  tuteur: {
    nom: string;
    prenoms: string;
    adresse: string;
    email?: string;
    whatsapp: string;
    secondaire?: string;
    typePiece?: string;
    numeroPiece?: string;
    departement?: string;
    paysResidence?: string;
  };
  membres: Array<{
    nomComplet: string;
    typePiece?: string;
    numeroPiece?: string;
    verifyUrl?: string;
    photoDataUrl?: string;
  }>;
  ayantDroit: {
    nomComplet: string;
    filiation?: string;
    adresse: string;
    whatsapp: string;
    secondaire?: string;
    email?: string;
  };
};

const PAGE_WIDTH = 595.2756;
const PAGE_HEIGHT = 841.8898;
const NAVY = rgb(5 / 255, 18 / 255, 90 / 255);
const ORANGE = rgb(255 / 255, 122 / 255, 0);
const BLUE = rgb(27 / 255, 42 / 255, 155 / 255);
const MUTED = rgb(107 / 255, 114 / 255, 128 / 255);
const LINE = rgb(214 / 255, 220 / 255, 230 / 255);
const WHITE = rgb(1, 1, 1);
const PALE = rgb(246 / 255, 247 / 255, 251 / 255);

type Fonts = {
  bold: PDFFont;
  medium: PDFFont;
  light: PDFFont;
  script: PDFFont;
};

const clean = (value: unknown, fallback = "Non renseigné") => {
  const text = String(value ?? "").trim();
  return text || fallback;
};

const pieceLabel = (value?: string) => {
  const labels: Record<string, string> = {
    cni: "CNI",
    passeport: "Passeport",
    sejour: "Carte de séjour",
    permis: "Permis de conduire",
    autre: "Autre pièce",
  };
  return value ? labels[value] || value : "Non renseigné";
};

export function blobVersDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Lecture du fichier impossible."));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(blob);
  });
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function fetchBytes(path: string): Promise<Uint8Array> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Ressource PDF introuvable : " + path);
  return new Uint8Array(await response.arrayBuffer());
}

async function fetchFirstAvailable(paths: string[]): Promise<Uint8Array> {
  let lastError: unknown;
  for (const path of paths) {
    try {
      return await fetchBytes(path);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Police de caractères introuvable.");
}

async function loadFonts(pdf: PDFDocument): Promise<Fonts> {
  pdf.registerFontkit(fontkit);
  const [boldBytes, mediumBytes, lightBytes, scriptBytes] = await Promise.all([
    fetchBytes("/fonts/poppins-bold.ttf"),
    fetchBytes("/fonts/poppins-medium.ttf"),
    fetchBytes("/fonts/poppins-light.ttf"),
    fetchFirstAvailable(["/fonts/texgyrechorus-italic.otf", "/fonts/texgyrechorus-italic.ttf"]),
  ]);
  const [bold, medium, light, script] = await Promise.all([
    pdf.embedFont(boldBytes, { subset: true }),
    pdf.embedFont(mediumBytes, { subset: true }),
    pdf.embedFont(lightBytes, { subset: true }),
    pdf.embedFont(scriptBytes, { subset: true }),
  ]);
  return { bold, medium, light, script };
}

function topY(top: number) {
  return PAGE_HEIGHT - top;
}

function drawTextTop(
  page: PDFPage,
  text: string,
  x: number,
  baselineTop: number,
  size: number,
  font: PDFFont,
  color = NAVY,
  align: "left" | "center" | "right" = "left",
) {
  const width = font.widthOfTextAtSize(text, size);
  const left = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  page.drawText(text, { x: left, y: topY(baselineTop), size, font, color });
}

function fitTextTop(
  page: PDFPage,
  value: unknown,
  x: number,
  baselineTop: number,
  maxWidth: number,
  font: PDFFont,
  size = 14,
  minSize = 7.2,
  color = BLUE,
) {
  const text = clean(value);
  let fontSize = size;
  while (fontSize > minSize && font.widthOfTextAtSize(text, fontSize) > maxWidth) fontSize -= 0.35;
  drawTextTop(page, text, x, baselineTop, fontSize, font, color);
}

function drawRectTop(page: PDFPage, x: number, top: number, width: number, height: number, color: typeof WHITE, opacity = 1) {
  page.drawRectangle({
    x,
    y: PAGE_HEIGHT - top - height,
    width,
    height,
    color,
    opacity,
  });
}

function drawLineTop(page: PDFPage, x1: number, x2: number, top: number, color = LINE, thickness = 0.55) {
  page.drawLine({
    start: { x: x1, y: topY(top) },
    end: { x: x2, y: topY(top) },
    color,
    thickness,
  });
}

function drawValue(page: PDFPage, fonts: Fonts, value: unknown, x: number, baselineTop: number, width: number, size = 13.6) {
  fitTextTop(page, value, x, baselineTop, width, fonts.script, size, 7.3, BLUE);
}

function drawStatus(page: PDFPage, fonts: Fonts, status: string, kind: "valid" | "pending" | "refused") {
  drawRectTop(page, 205, 132, 185, 20, WHITE);
  const fill = kind === "valid" ? rgb(232 / 255, 247 / 255, 238 / 255) : kind === "refused" ? rgb(254 / 255, 242 / 255, 242 / 255) : rgb(239 / 255, 243 / 255, 250 / 255);
  const textColor = kind === "valid" ? rgb(21 / 255, 128 / 255, 61 / 255) : kind === "refused" ? rgb(185 / 255, 28 / 255, 28 / 255) : NAVY;
  page.drawRectangle({ x: 213.5, y: PAGE_HEIGHT - 152, width: 168, height: 17, color: fill });
  page.drawCircle({ x: 213.5, y: PAGE_HEIGHT - 143.5, size: 8.5, color: fill });
  page.drawCircle({ x: 381.5, y: PAGE_HEIGHT - 143.5, size: 8.5, color: fill });
  page.drawCircle({ x: 224, y: PAGE_HEIGHT - 143.5, size: 2.5, color: textColor });
  fitTextTop(page, status, 230, 146.5, 150, fonts.medium, 6.7, 5.3, textColor);
}

async function loadBrowserImage(dataUrl: string): Promise<HTMLImageElement | null> {
  const source = String(dataUrl || "").trim();
  if (!source) return null;
  const normalized = /^data:image\//i.test(source) || /^https?:\/\//i.test(source)
    ? source
    : "data:image/jpeg;base64," + source.replace(/^data:[^,]*,/, "");
  const image = new Image();
  image.decoding = "async";
  const loaded = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Image source illisible."));
  });
  image.src = normalized;
  try {
    if (!image.complete || !image.naturalWidth) await loaded;
    if (!image.naturalWidth || !image.naturalHeight) return null;
    return image;
  } catch {
    return null;
  }
}

async function imageFromDataUrl(pdf: PDFDocument, dataUrl: string) {
  try {
    const image = await loadBrowserImage(dataUrl);
    if (!image) return null;
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    const pngDataUrl = canvas.toDataURL("image/png");
    return await pdf.embedPng(dataUrlBytes(pngDataUrl));
  } catch (error) {
    console.warn("[LE GARROT PDF] Signature ignorée : source image illisible.", error);
    return null;
  }
}

async function imageToCircle(dataUrl: string, size = 320): Promise<string | null> {
  try {
    const image = await loadBrowserImage(dataUrl);
    if (!image) return null;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.clearRect(0, 0, size, size);
    context.save();
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.closePath();
    context.clip();
    const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
    context.restore();
    return canvas.toDataURL("image/png");
  } catch (error) {
    console.warn("[LE GARROT PDF] Photo ignorée : source image illisible.", error);
    return null;
  }
}

async function svgToPng(svg: string, size = 160): Promise<string> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Préparation du QR code impossible.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
    context.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function drawQr(page: PDFPage, pdf: PDFDocument, url: string | undefined, numero: string, fonts: Fonts, restorePanel = false) {
  if (restorePanel) {
    page.drawRectangle({
      x: 478,
      y: PAGE_HEIGHT - 446,
      width: 70,
      height: 77,
      color: WHITE,
      borderColor: LINE,
      borderWidth: 0.6,
    });
  }
  if (!url) return;
  const [{ QRCodeSVG }, { createElement }, { renderToStaticMarkup }] = await Promise.all([
    import("qrcode.react"),
    import("react"),
    import("react-dom/server"),
  ]);
  try {
    const absoluteUrl = url.startsWith("http") ? url : new URL(url, window.location.origin).href;
    const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value: absoluteUrl, size: 160, level: "H", includeMargin: true }));
    const png = await svgToPng(svg);
    const image = await pdf.embedPng(dataUrlBytes(png));
    page.drawImage(image, { x: 487, y: PAGE_HEIGHT - 370 - 52, width: 52, height: 52 });
    drawTextTop(page, "VÉRIFICATION · " + clean(numero), 480, 435.5, 5.3, fonts.light, MUTED);
  } catch (error) {
    console.warn("[LE GARROT PDF] QR code non intégré ; le document reste générable.", error);
    drawTextTop(page, "Vérification en ligne", 480, 435.5, 5.3, fonts.light, MUTED);
  }
}

function drawMemberCard(page: PDFPage, fonts: Fonts, members: FicheAdhesion["membres"]) {
  if (members.length <= 1) {
    drawTextTop(page, "SOUS-TUTEUR N° 1", 50, 384.8, 7.4, fonts.bold, NAVY);
    const member = members[0];
    drawValue(page, fonts, member?.nomComplet, 53, 413.2, 210, 13.2);
    drawValue(page, fonts, pieceLabel(member?.typePiece), 290.8, 413.2, 154, 12.4);
    drawValue(page, fonts, member?.numeroPiece, 53, 440, 210, 11.8);
    return;
  }

  // Le modèle original ne prévoit qu'une ligne : la zone est réorganisée en tableau compact sans toucher au reste de la fiche.
  drawRectTop(page, 39.5, 369.5, 516, 73.5, PALE);
  drawTextTop(page, "NOM ET PRÉNOMS", 50, 385, 5.8, fonts.medium, MUTED);
  drawTextTop(page, "PIÈCE", 240, 385, 5.8, fonts.medium, MUTED);
  drawTextTop(page, "N° DE PIÈCE", 337, 385, 5.8, fonts.medium, MUTED);
  const visible = members.slice(0, 4);
  visible.forEach((member, index) => {
    const baseline = 402 + index * 10.2;
    fitTextTop(page, member.nomComplet, 50, baseline, 180, fonts.script, 9.2, 7.1, BLUE);
    fitTextTop(page, pieceLabel(member.typePiece), 240, baseline, 90, fonts.script, 8.8, 7.1, BLUE);
    fitTextTop(page, member.numeroPiece, 337, baseline, 128, fonts.script, 8.8, 7.1, BLUE);
    if (index < visible.length - 1) drawLineTop(page, 50, 466, baseline + 2.3, LINE, 0.35);
  });
}

function drawAnnexHeader(page: PDFPage, fonts: Fonts, numero: string, date: string, pageNumber: number, pageCount: number) {
  drawRectTop(page, 0, 0, PAGE_WIDTH, 10, NAVY);
  drawRectTop(page, 0, 0, 130, 10, ORANGE);
  drawRectTop(page, 0, PAGE_HEIGHT - 6, PAGE_WIDTH, 6, NAVY);
  drawRectTop(page, PAGE_WIDTH - 130, PAGE_HEIGHT - 6, 130, 6, ORANGE);
  drawTextTop(page, "MUTUELLE D'ASSISTANCE LE GARROT", 116, 55, 15, fonts.bold, NAVY);
  drawTextTop(page, "Solidarité · Prévoyance · Assistance", 116, 72, 8, fonts.light, MUTED);
  drawTextTop(page, "ANNEXE — SOUS-TUTEURS", PAGE_WIDTH / 2, 116, 16, fonts.bold, NAVY, "center");
  drawTextTop(page, "DOSSIER : " + clean(numero), 38, 145, 8, fonts.medium, MUTED);
  drawTextTop(page, "Éditée le " + date, PAGE_WIDTH - 38, 145, 8, fonts.light, MUTED, "right");
  drawLineTop(page, 38, PAGE_WIDTH - 38, 158, NAVY, 0.7);
  drawTextTop(page, "NOM ET PRÉNOMS", 50, 183, 7, fonts.bold, NAVY);
  drawTextTop(page, "PIÈCE D'IDENTITÉ", 315, 183, 7, fonts.bold, NAVY);
  drawTextTop(page, "NUMÉRO DE PIÈCE", 430, 183, 7, fonts.bold, NAVY);
  drawLineTop(page, 50, PAGE_WIDTH - 50, 188, ORANGE, 0.9);
  drawTextTop(page, "MUTUELLE D'ASSISTANCE LE GARROT", 38, 802, 7, fonts.bold, NAVY);
  drawTextTop(page, clean(numero) + " · Page " + pageNumber + " / " + pageCount, PAGE_WIDTH - 38, 802, 6.5, fonts.light, MUTED, "right");
  drawTextTop(page, "Document officiel — annexe à la fiche d'adhésion.", 38, 813, 6.5, fonts.light, MUTED);
}

function drawAnnexRows(page: PDFPage, fonts: Fonts, members: FicheAdhesion["membres"]) {
  const startTop = 212;
  const rowHeight = 28;
  members.forEach((member, index) => {
    const baseline = startTop + index * rowHeight;
    fitTextTop(page, member.nomComplet, 50, baseline, 250, fonts.script, 12.5, 8.2, BLUE);
    fitTextTop(page, pieceLabel(member.typePiece), 315, baseline, 105, fonts.script, 11.5, 8, BLUE);
    fitTextTop(page, member.numeroPiece, 430, baseline, 115, fonts.script, 11.5, 8, BLUE);
    drawLineTop(page, 50, PAGE_WIDTH - 50, baseline + 8, LINE, 0.45);
  });
}

export async function genererFicheAdhesionPdf(data: FicheAdhesion, officielle = false): Promise<Blob> {
  const templateBytes = await fetchBytes(adhesionTemplateUrl);
  const pdf = await PDFDocument.load(templateBytes);
  const fonts = await loadFonts(pdf);
  const page = pdf.getPages()[0];
  const date = clean(data.dateDemande, new Date().toLocaleDateString("fr-FR"));
  const numero = clean(data.numero);
  const members = data.membres?.length ? data.membres : [{ nomComplet: "Non renseigné" }];
  const status = officielle
    ? "DOSSIER VALIDÉ PAR LE BUREAU"
    : data.statut === "refuse"
      ? "DOSSIER REFUSÉ"
      : data.statut === "valide"
        ? "VALIDÉ — PAIEMENT D'ADHÉSION EN ATTENTE"
        : "DEMANDE EN ATTENTE DE VALIDATION";
  const statusKind = officielle || data.statut === "valide" ? "valid" : data.statut === "refuse" ? "refused" : "pending";

  // Les textes fixes, les lignes, le logo, le filigrane et la géométrie proviennent du PDF officiel original.
  fitTextTop(page, numero, 419.3, 61.5, 130, fonts.bold, 13.1, 9, NAVY);
  fitTextTop(page, "Établie le " + date, 419.3, 74.5, 135, fonts.light, 7.1, 6, MUTED);
  const title = "FICHE OFFICIELLE D'ADHÉSION";
  let titleSize = 16;
  while (titleSize > 12 && fonts.bold.widthOfTextAtSize(title, titleSize) > 500) titleSize -= 0.5;
  drawTextTop(page, title, PAGE_WIDTH / 2, 130.5, titleSize, fonts.bold, NAVY, "center");
  drawStatus(page, fonts, status, statusKind);

  // 1. Adhérent principal / tuteur
  const t = data.tuteur;
  drawValue(page, fonts, t.nom, 41, 214.2, 190);
  drawValue(page, fonts, t.prenoms, 252.6, 214.2, 190);
  drawValue(page, fonts, t.adresse, 41, 242.2, 190, 12.8);
  drawValue(page, fonts, t.departement || t.paysResidence, 41, 270.2, 190, 12.6);
  drawValue(page, fonts, t.email, 252.6, 270.2, 190, 11.8);
  drawValue(page, fonts, t.whatsapp, 41, 298.2, 190, 12.6);
  drawValue(page, fonts, t.secondaire, 252.6, 298.2, 190, 12.6);
  drawValue(page, fonts, pieceLabel(t.typePiece), 41, 326.2, 190, 12.6);
  drawValue(page, fonts, t.numeroPiece, 252.6, 326.2, 190, 11.8);

  // Photo : l'image de l'exemplaire est masquée, le cercle et son encadrement d'origine sont conservés.
  const circularPhoto = data.photoDataUrl ? await imageToCircle(data.photoDataUrl) : null;
  if (circularPhoto) {
    try {
      const image = await pdf.embedPng(dataUrlBytes(circularPhoto));
      page.drawImage(image, { x: 468.2756, y: PAGE_HEIGHT - 197 - 86, width: 86, height: 86 });
    } catch (error) {
      console.warn("[LE GARROT PDF] Photo non intégrée ; génération poursuivie.", error);
      page.drawCircle({ x: 511.2756, y: PAGE_HEIGHT - 240, size: 39, color: PALE });
      drawTextTop(page, "PHOTO", 511.2756, 243, 7, fonts.medium, MUTED, "center");
    }
  } else {
    page.drawCircle({ x: 511.2756, y: PAGE_HEIGHT - 240, size: 39, color: PALE });
    drawTextTop(page, "PHOTO", 511.2756, 243, 7, fonts.medium, MUTED, "center");
  }

  // 2. Personnes couvertes et QR de vérification
  const count = members.length;
  drawTextTop(page, count === 1 ? "SOUS-TUTEUR (1)" : "SOUS-TUTEURS (" + count + ")", 61, 359.5, 8.6, fonts.bold, NAVY);
  drawMemberCard(page, fonts, members);
  await drawQr(page, pdf, members[0]?.verifyUrl, numero, fonts, members.length > 1);

  // 3. Ayant droit
  const a = data.ayantDroit;
  drawValue(page, fonts, a.nomComplet, 41, 500.2, 190);
  drawValue(page, fonts, a.filiation, 252.6, 500.2, 190);
  drawValue(page, fonts, a.adresse, 41, 528.2, 190, 12.8);
  drawValue(page, fonts, a.whatsapp, 252.6, 528.2, 190, 12.6);
  drawValue(page, fonts, a.secondaire, 41, 556.2, 190, 12.6);

  // 4. Informations de l'adhésion
  drawValue(page, fonts, data.formule, 41, 616.2, 190, 12.8);
  drawValue(page, fonts, date, 252.6, 616.2, 190, 12.8);

  // Signature manuscrite du demandeur en bleu, dans la zone prévue par le modèle.
  if (data.signatureDataUrl) {
    const signature = await imageFromDataUrl(pdf, data.signatureDataUrl);
    if (signature) {
      page.drawImage(signature, { x: 68, y: PAGE_HEIGHT - 728, width: 190, height: 43 });
    } else {
      drawTextTop(page, "Signature non disponible — à renouveler", 68, 731, 6.5, fonts.light, MUTED);
    }
  }

  // Le cachet et la signature du Président présents dans le modèle ne sont visibles que sur une fiche validée.
  if (!officielle) {
    drawRectTop(page, 317, 674, 116, 77, WHITE);
    page.drawCircle({ x: 489.3, y: PAGE_HEIGHT - 712, size: 39.5, color: WHITE });
    drawTextTop(page, "Réservé au Bureau Exécutif", 431.5, 715, 8, fonts.medium, MUTED, "center");
    drawTextTop(page, "Signature", 319.6, 755, 6.5, fonts.light, MUTED);
    drawTextTop(page, "Cachet de la Mutuelle", 472.7, 755, 6.5, fonts.light, MUTED);
  }

  // Référence et pagination du pied de page.
  drawTextTop(page, numero + " · Édité le " + date, 557.2, 802, 6.5, fonts.light, MUTED, "right");

  // Les personnes supplémentaires sont placées sur une annexe afin d'éviter tout chevauchement.
  const annexPageCount = members.length > 4 ? Math.ceil((members.length - 4) / 20) : 0;
  const totalPages = 1 + annexPageCount;
  drawTextTop(page, "Page 1 / " + totalPages, 557.2, 812, 6.3, fonts.light, MUTED, "right");
  if (annexPageCount > 0) {
    const extras = members.slice(4);
    const perPage = 20;
    let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
    try {
      logo = await pdf.embedPng(dataUrlBytes(GARROT_OFFICIAL_ASSETS.logo));
    } catch (error) {
      console.warn("[LE GARROT PDF] Logo raster non intégré ; remplacement typographique utilisé.", error);
    }
    for (let start = 0; start < extras.length; start += perPage) {
      const annex = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      const pageNumber = 2 + Math.floor(start / perPage);
      drawAnnexHeader(annex, fonts, numero, date, pageNumber, totalPages);
      if (logo) annex.drawImage(logo, { x: 38, y: PAGE_HEIGHT - 24.5 - 67.5, width: 66, height: 67.5 });
      else drawTextTop(annex, "LE GARROT", 38, 58, 12, fonts.bold, NAVY);
      drawAnnexRows(annex, fonts, extras.slice(start, start + perPage));
    }
  }

  const bytes = await pdf.save();
  const blobBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([blobBuffer], { type: "application/pdf" });
}
