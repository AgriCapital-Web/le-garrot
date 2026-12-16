import type { jsPDF } from "jspdf";
import { GARROT_OFFICIAL_ASSETS } from "@/lib/garrot-official-assets";

export type FicheAdhesion = {
  numero: string;
  formule: string;
  statut: "en_attente" | "valide" | "refuse";
  dateDemande: string;
  photoDataUrl?: string;
  signatureDataUrl?: string;
  tuteur: { nom: string; prenoms: string; adresse: string; email?: string; whatsapp: string; secondaire?: string; typePiece?: string; numeroPiece?: string; departement?: string; paysResidence?: string };
  membres: Array<{ nomComplet: string; typePiece?: string; numeroPiece?: string; verifyUrl?: string; photoDataUrl?: string }>;
  ayantDroit: { nomComplet: string; filiation?: string; adresse: string; whatsapp: string; secondaire?: string; email?: string };
};

const COLORS = {
  navy: [5, 18, 90] as [number, number, number],
  orange: [255, 122, 0] as [number, number, number],
  green: [21, 128, 61] as [number, number, number],
  muted: [107, 114, 128] as [number, number, number],
  line: [214, 220, 230] as [number, number, number],
  blue: [27, 42, 122] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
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

function addText(pdf: jsPDF, value: string, x: number, y: number, size: number, color: [number, number, number] = COLORS.navy, font = "helvetica", style = "normal", align?: "left" | "center" | "right") {
  pdf.setFont(font, style);
  pdf.setFontSize(size);
  pdf.setTextColor(...color);
  pdf.text(value, x, y, align ? { align } : undefined);
}

function fitText(pdf: jsPDF, value: unknown, x: number, y: number, width: number, size = 12, color: [number, number, number] = COLORS.blue) {
  const text = clean(value);
  let fontSize = size;
  pdf.setFont("times", "italic");
  while (fontSize > 7.2) {
    pdf.setFontSize(fontSize);
    if (pdf.getTextWidth(text) <= width) break;
    fontSize -= 0.4;
  }
  pdf.setTextColor(...color);
  pdf.text(text, x, y);
}

function drawField(pdf: jsPDF, label: string, value: unknown, x: number, labelY: number, width: number, valueSize = 12.5) {
  addText(pdf, label.toLocaleUpperCase("fr-FR"), x, labelY, 6.3, COLORS.muted, "helvetica", "bold");
  fitText(pdf, value, x + 3, labelY + 14, width - 7, valueSize);
  pdf.setDrawColor(...COLORS.line);
  pdf.setLineWidth(0.6);
  pdf.line(x, labelY + 17, x + width, labelY + 17);
}

function drawSection(pdf: jsPDF, number: number, label: string, y: number, lineStart: number) {
  pdf.setFillColor(...COLORS.navy);
  pdf.roundedRect(38, y - 12, 16, 16, 2, 2, "F");
  addText(pdf, String(number), 46, y - 1.5, 8.5, COLORS.white, "helvetica", "bold", "center");
  addText(pdf, label, 61, y, 9.2, COLORS.navy, "helvetica", "bold");
  pdf.setDrawColor(...COLORS.orange);
  pdf.setLineWidth(1.4);
  pdf.line(lineStart, y - 3, 557.3, y - 3);
}

function imageFormat(dataUrl: string) {
  return dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG";
}

async function imageToCircle(dataUrl: string, size = 320): Promise<string> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Préparation de la photo impossible.");
  context.clearRect(0, 0, size, size);
  context.save();
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  context.closePath();
  context.clip();
  const scale = Math.max(size / image.width, size / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
  context.restore();
  return canvas.toDataURL("image/png");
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

export async function genererFicheAdhesionPdf(data: FicheAdhesion, officielle = false): Promise<Blob> {
  const [{ jsPDF }, { QRCodeSVG }, { createElement }, { renderToStaticMarkup }] = await Promise.all([
    import("jspdf"),
    import("qrcode.react"),
    import("react"),
    import("react-dom/server"),
  ]);

  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  const pageWidth = 595.2756;
  const pageHeight = 841.8898;
  const date = clean(data.dateDemande, new Date().toLocaleDateString("fr-FR"));
  const members = data.membres || [];
  const status = officielle
    ? "DOSSIER VALIDÉ PAR LE BUREAU"
    : data.statut === "refuse"
      ? "DOSSIER REFUSÉ"
      : data.statut === "valide"
        ? "DOSSIER VALIDÉ — EN ATTENTE DU PAIEMENT D’ADHÉSION"
        : "DEMANDE ENREGISTRÉE — EN ATTENTE DE VALIDATION";

  // Bandeaux et identité institutionnelle
  pdf.setFillColor(...COLORS.navy);
  pdf.rect(0, 0, pageWidth, 10, "F");
  pdf.setFillColor(...COLORS.orange);
  pdf.rect(0, 0, 130, 10, "F");
  pdf.setFillColor(...COLORS.navy);
  pdf.rect(0, pageHeight - 6, pageWidth, 6, "F");
  pdf.setFillColor(...COLORS.orange);
  pdf.rect(pageWidth - 130, pageHeight - 6, 130, 6, "F");

  pdf.addImage(GARROT_OFFICIAL_ASSETS.logo, "PNG", 38, 24.5, 66, 67.5, "garrot-logo", "FAST");
  addText(pdf, "MUTUELLE D'ASSISTANCE", 116, 50, 15.5, COLORS.navy, "helvetica", "bold");
  addText(pdf, "LE GARROT", 116, 67, 15.5, COLORS.orange, "helvetica", "bold");
  addText(pdf, "Solidarité · Prévoyance · Assistance", 116, 80, 7.6, COLORS.muted);

  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(...COLORS.line);
  pdf.roundedRect(407.3, 32, 150, 50, 6, 6, "FD");
  pdf.setFillColor(...COLORS.orange);
  pdf.rect(407.3, 32, 3, 50, "F");
  addText(pdf, "RÉFÉRENCE DOSSIER", 419.3, 45, 6.5, COLORS.muted, "helvetica", "bold");
  addText(pdf, clean(data.numero), 419.3, 60, 14, COLORS.navy, "helvetica", "bold");
  addText(pdf, "Établie le " + date, 419.3, 74, 7.2, COLORS.muted);

  pdf.setDrawColor(...COLORS.navy);
  pdf.setLineWidth(0.8);
  pdf.line(38, 100, 557.3, 100);

  addText(pdf, officielle ? "FICHE OFFICIELLE D'ADHÉSION" : "RÉCÉPISSÉ DE DEMANDE D'ADHÉSION", pageWidth / 2, 128, 16, COLORS.navy, "helvetica", "bold", "center");
  const badgeWidth = Math.min(235, Math.max(168, pdf.getTextWidth(status) + 28));
  pdf.setFillColor(officielle ? 232 : data.statut === "refuse" ? 254 : 239, officielle ? 247 : data.statut === "refuse" ? 242 : 246, officielle ? 238 : data.statut === "refuse" ? 242 : 255);
  pdf.roundedRect((pageWidth - badgeWidth) / 2, 135, badgeWidth, 15, 7, 7, "F");
  addText(pdf, status, pageWidth / 2, 145.5, 7, officielle ? COLORS.green : data.statut === "refuse" ? [185, 28, 28] : COLORS.navy, "helvetica", "bold", "center");

  // 1. Adhérent principal / tuteur
  drawSection(pdf, 1, "ADHÉRENT PRINCIPAL / TUTEUR", 182.5, 210.3);
  drawField(pdf, "Nom", data.tuteur.nom, 38, 199, 197.6);
  drawField(pdf, "Prénoms", data.tuteur.prenoms, 249.6, 199, 197.6);
  drawField(pdf, "Adresse", data.tuteur.adresse, 38, 227, 197.6, 11.5);
  drawField(pdf, "Département / Pays", data.tuteur.departement || data.tuteur.paysResidence, 38, 255, 197.6, 11.5);
  drawField(pdf, "E-mail", data.tuteur.email, 249.6, 255, 197.6, 10.5);
  drawField(pdf, "Téléphone / WhatsApp", data.tuteur.whatsapp, 38, 283, 197.6, 11.5);
  drawField(pdf, "Téléphone secondaire", data.tuteur.secondaire, 249.6, 283, 197.6, 11.5);
  drawField(pdf, "Pièce d'identité", pieceLabel(data.tuteur.typePiece), 38, 311, 197.6, 11.5);
  drawField(pdf, "Numéro de pièce", data.tuteur.numeroPiece, 249.6, 311, 197.6, 10.5);

  pdf.setFillColor(...COLORS.navy);
  pdf.circle(511.3, 240, 48, "F");
  pdf.setDrawColor(...COLORS.orange);
  pdf.setLineWidth(2);
  pdf.circle(511.3, 240, 48, "S");
  if (data.photoDataUrl) {
    const photo = await imageToCircle(data.photoDataUrl);
    pdf.addImage(photo, "PNG", 463.3, 192, 96, 96, "photo-tuteur", "FAST");
  } else {
    addText(pdf, "PHOTO", 511.3, 243, 8, COLORS.white, "helvetica", "bold", "center");
  }

  // 2. Personnes couvertes et contrôle
  drawSection(pdf, 2, members.length === 1 ? "PERSONNE COUVERTE (1)" : "PERSONNES COUVERTES (" + members.length + ")", 357.5, 131.1);
  if (members.length <= 1) {
    const member = members[0];
    addText(pdf, "PERSONNE COUVERTE N° 1", 50, 383, 7.5, COLORS.navy, "helvetica", "bold");
    drawField(pdf, "Nom et prénoms", member?.nomComplet || "Non renseigné", 50, 397, 218, 11.5);
    drawField(pdf, "Pièce d'identité", pieceLabel(member?.typePiece), 287.8, 397, 159.5, 10.5);
    drawField(pdf, "N° de pièce", member?.numeroPiece, 50, 434, 218, 10.5);
    if (member?.verifyUrl) {
      const url = member.verifyUrl.startsWith("http") ? member.verifyUrl : new URL(member.verifyUrl, window.location.origin).href;
      const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value: url, size: 160, level: "H", includeMargin: true }));
      const qr = await svgToPng(svg);
      pdf.addImage(qr, "PNG", 480, 376, 64, 64, "verification-qr", "FAST");
      addText(pdf, "VÉRIFICATION · " + clean(data.numero), 480, 453, 5.6, COLORS.muted, "helvetica", "bold");
    }
  } else {
    const rowStart = 383;
    const rowHeight = members.length <= 3 ? 21 : 16;
    const fontSize = members.length <= 3 ? 9 : 7.8;
    for (let i = 0; i < members.length; i++) {
      const y = rowStart + i * rowHeight;
      pdf.setFillColor(...COLORS.navy);
      pdf.roundedRect(38, y - 9, 16, 13, 2, 2, "F");
      addText(pdf, String(i + 1), 46, y, 7, COLORS.white, "helvetica", "bold", "center");
      fitText(pdf, members[i].nomComplet, 61, y, 185, fontSize);
      fitText(pdf, pieceLabel(members[i].typePiece), 254, y, 105, fontSize);
      fitText(pdf, members[i].numeroPiece, 365, y, 100, fontSize);
      pdf.setDrawColor(...COLORS.line);
      pdf.line(61, y + 4, 465, y + 4);
      if (members[i].verifyUrl) {
        const url = members[i].verifyUrl.startsWith("http") ? members[i].verifyUrl : new URL(members[i].verifyUrl, window.location.origin).href;
        const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value: url, size: 80, level: "H", includeMargin: true }));
        const qr = await svgToPng(svg, 80);
        pdf.addImage(qr, "PNG", 490, y - 9, 22, 22, "verification-qr-" + i, "FAST");
      }
    }
  }

  // 3. Ayant droit
  drawSection(pdf, 3, "AYANT DROIT", 469.5, 131.1);
  drawField(pdf, "Nom et prénoms", data.ayantDroit.nomComplet, 38, 485, 197.6, 11.5);
  drawField(pdf, "Filiation", data.ayantDroit.filiation, 249.6, 485, 197.6, 11.5);
  drawField(pdf, "Adresse", data.ayantDroit.adresse, 38, 513, 197.6, 11.5);
  drawField(pdf, "Téléphone / WhatsApp", data.ayantDroit.whatsapp, 249.6, 513, 197.6, 11.5);
  drawField(pdf, "Téléphone secondaire", data.ayantDroit.secondaire, 38, 541, 197.6, 11.5);

  // 4. Informations de l'adhésion
  drawSection(pdf, 4, "INFORMATIONS DE L'ADHÉSION", 585.5, 209.8);
  drawField(pdf, "Formule", data.formule, 38, 601, 197.6, 11.5);
  drawField(pdf, "Date de la demande", date, 249.6, 601, 197.6, 11.5);

  addText(pdf, "L'adhérent certifie l'exactitude des informations ci-dessus et s'engage à respecter les statuts et le règlement intérieur de la Mutuelle d'Assistance Le", 38, 636, 6.6, COLORS.muted);
  addText(pdf, "Garrot. Toute fausse déclaration peut entraîner la radiation du dossier.", 38, 645, 6.6, COLORS.muted);

  // Signatures : demandeur à gauche, Président et cachet officiel à droite.
  const boxY = 658;
  const boxHeight = 104;
  const leftX = 38;
  const rightX = 305.6;
  const boxWidth = 251.6;
  for (const x of [leftX, rightX]) {
    pdf.setDrawColor(...COLORS.line);
    pdf.setLineWidth(0.8);
    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(x, boxY, boxWidth, boxHeight, 6, 6, "FD");
    pdf.setFillColor(...COLORS.navy);
    pdf.roundedRect(x, boxY, boxWidth, 16, 6, 6, "F");
    pdf.rect(x, boxY + 8, boxWidth, 8, "F");
  }
  addText(pdf, "L'ADHÉRENT", leftX + boxWidth / 2, 669.5, 7, COLORS.white, "helvetica", "bold", "center");
  addText(pdf, "LE PRÉSIDENT & CACHET DE LA MUTUELLE", rightX + boxWidth / 2, 669.5, 7, COLORS.white, "helvetica", "bold", "center");

  if (data.signatureDataUrl) {
    pdf.addImage(data.signatureDataUrl, imageFormat(data.signatureDataUrl), 68, 680, 205, 42, "signature-demandeur", "FAST");
  } else {
    addText(pdf, "Signature du demandeur", 163.8, 708, 9, COLORS.muted, "times", "italic", "center");
  }
  addText(pdf, "Signature précédée de la mention « Lu et approuvé »", 68, 750, 6.5, COLORS.muted);

  if (officielle) {
    pdf.addImage(GARROT_OFFICIAL_ASSETS.presidentSignature, "PNG", 319.6, 675.3, 112, 74.7, "signature-president", "FAST");
    pdf.addImage(GARROT_OFFICIAL_ASSETS.stamp, "PNG", 453.3, 676, 72, 72, "cachet-mutuelle", "FAST");
  } else {
    addText(pdf, "Réservé au Bureau Exécutif", rightX + boxWidth / 2, 714, 8, COLORS.muted, "helvetica", "italic", "center");
  }
  addText(pdf, "Signature", 319.6, 755, 6.5, COLORS.muted);
  addText(pdf, "Cachet de la Mutuelle", 472.7, 755, 6.5, COLORS.muted);

  // Pied de page officiel
  pdf.setDrawColor(...COLORS.orange);
  pdf.setLineWidth(1.2);
  pdf.line(38, 790, 98, 790);
  pdf.setDrawColor(...COLORS.navy);
  pdf.setLineWidth(0.6);
  pdf.line(98, 790, 557.3, 790);
  addText(pdf, "MUTUELLE D'ASSISTANCE LE GARROT", 38, 802, 7, COLORS.navy, "helvetica", "bold");
  addText(pdf, clean(data.numero) + " · Édité le " + date, 557.3, 802, 6.6, COLORS.muted, "helvetica", "normal", "right");
  addText(pdf, "Document officiel : toute altération ou reproduction non autorisée est interdite.", 38, 812, 6.6, COLORS.muted);
  addText(pdf, "Page 1 / 1", 557.3, 812, 6.6, COLORS.muted, "helvetica", "normal", "right");
  addText(pdf, "RCCM : CI-ABJ-03-2023-A10-02424 · Tél. : +225 07 09 67 79 25", 38, 822, 6.6, COLORS.muted);

  return pdf.output("blob");
}
