/**
 * ════════════════════════════════════════════════════════════════════════════
 *  generateFicheAdhesion.ts — Mutuelle d'Assistance LE GARROT
 *  Génère la « Fiche officielle d'adhésion » en PDF (A4), 100 % adaptative.
 * ════════════════════════════════════════════════════════════════════════════
 *
 *  - Aucune dépendance à la base de données ni à React : ce fichier reçoit des DONNÉES
 *    et des IMAGES (Uint8Array) et renvoie un PDF (Uint8Array).
 *  - Fonctionne à l'identique dans le navigateur (React/Vite) et dans une
 *    fonction serveur Node.
 *  - Dépendances npm : `pdf-lib` et `qrcode-generator` (rien d'autre).
 *
 *  ADAPTATION AUTOMATIQUE
 *  - Les sections sont une LISTE : on ajoute / retire des champs ou des
 *    colonnes en changeant seulement les données, jamais le dessin.
 *  - Personnes couvertes / ayants droit : tableau à N lignes (1, 5, 10, 30…).
 *    Les lignes se compactent, le texte long passe à la ligne, la pagination
 *    est automatique (en-tête du tableau répété sur la page suivante).
 *  - Pied de page « Page X / N » calculé à la fin.
 */

import {
  PDFDocument,
  PDFFont,
  PDFImage,
  PDFPage,
  StandardFonts,
  type Color,
  rgb,
  degrees,
  pushGraphicsState,
  popGraphicsState,
  moveTo,
  appendBezierCurve,
  closePath,
  clip,
  endPath,
} from 'pdf-lib';
import qrcode from 'qrcode-generator';

/* ──────────────────────────────── TYPES ──────────────────────────────── */

/** Un champ « Libellé / valeur ». `full: true` = occupe toute la largeur. */
export interface Field {
  label: string;
  value?: string | null;
  full?: boolean;
}

/** Colonne d'un tableau. `weight` = largeur relative (défaut 1). */
export interface Column {
  key: string;
  label: string;
  weight?: number;
}

/** Bloc à droite d'une section de champs : photo ronde ou QR code. */
export type Side =
  | { type: 'photo'; image?: Uint8Array | null }
  | { type: 'qr'; text: string; caption?: string };

export interface FieldsSection {
  kind: 'fields';
  title: string;
  fields: Field[];
  side?: Side;
}

export interface TableSection {
  kind: 'table';
  title: string;
  columns: Column[];
  rows: Array<Record<string, string | null | undefined>>;
  /** Ajoute « (n) » au titre. Défaut : true. */
  showCount?: boolean;
  /** Colonne « N° » automatique. Défaut : true. */
  numbered?: boolean;
  /** Texte si aucune ligne. */
  emptyText?: string;
}

export type Section = FieldsSection | TableSection;

export interface FicheData {
  /** Ex. « GAR-00001 » */
  reference: string;
  /** Date d'édition / de validation (Date ou « 2026-12-15 »). */
  date: Date | string;
  /** Titre du document. Défaut : « FICHE OFFICIELLE D'ADHÉSION ». */
  title?: string;
  /** Les sections, dans l'ordre d'affichage (numérotées automatiquement). */
  sections: Section[];
  /** Zone de signature de l'adhérent. */
  signature?: {
    /** PNG (fond transparent) de la signature dessinée à l'écran. */
    image?: Uint8Array | null;
    /** « Fait à … » */
    place?: string | null;
    /** Date de signature. */
    signedAt?: Date | string | null;
  };
}

export interface FicheAssets {
  /** Logo officiel (PNG). Obligatoire. */
  logo: Uint8Array;
  /** Cachet de la mutuelle (PNG transparent). */
  stamp?: Uint8Array | null;
  /** Signature du Président (PNG transparent). */
  presidentSignature?: Uint8Array | null;
}

export interface OrgConfig {
  line1: string;
  line2: string;
  tagline: string;
  footerName: string;
  footerNotice: string;
  footerLegal: string;
  engagement: string;
  memberBoxTitle: string;
  presidentBoxTitle: string;
  memberMention: string;
  memberCaption: string;
}

export interface ThemeConfig {
  navy: string;
  orange: string;
  grey: string;
  line: string;
  soft: string;
  /** Couleur de l'« encre » (valeurs saisies, signature). */
  ink: string;
}

export interface FicheOptions {
  org?: Partial<OrgConfig>;
  theme?: Partial<ThemeConfig>;
}

/* ───────────────────────────── CONFIG PAR DÉFAUT ───────────────────────────── */

const DEFAULT_ORG: OrgConfig = {
  line1: "MUTUELLE D'ASSISTANCE",
  line2: 'LE GARROT',
  tagline: 'Solidarité · Prévoyance · Assistance',
  footerName: "MUTUELLE D'ASSISTANCE LE GARROT",
  footerNotice: 'Document officiel — toute altération ou reproduction non autorisée est interdite.',
  footerLegal: 'RCCM : CI-ABJ-03-2023-A10-02424  ·  Tél. : +225 07 09 67 79 25',
  engagement:
    "L'adhérent certifie l'exactitude des informations ci-dessus et s'engage à respecter les statuts et le règlement " +
    "intérieur de la Mutuelle d'Assistance Le Garrot. Toute fausse déclaration peut entraîner la radiation du dossier.",
  memberBoxTitle: "L'ADHÉRENT",
  presidentBoxTitle: 'LE PRÉSIDENT — CACHET DE LA MUTUELLE',
  memberMention: 'Lu et approuvé',
  memberCaption: "Signature de l'adhérent",
};

const DEFAULT_THEME: ThemeConfig = {
  navy: '#05125A',
  orange: '#FF7A00',
  grey: '#6B7280',
  line: '#D5D9E6',
  soft: '#F4F6FB',
  ink: '#0A3DFF',
};

/* ───────────────────────────── CONSTANTES DE MISE EN PAGE ───────────────────────────── */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 38; // marge gauche/droite
const CW = PAGE_W - 2 * M; // largeur utile
const BOTTOM = 72; // limite basse du contenu (pied de page en dessous)
const ROW_H = 27; // hauteur d'une ligne de champs
const VALUE_SIZE = 10.2; // taille des valeurs « écrites »
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/* ───────────────────────────── UTILITAIRES ───────────────────────────── */

function hex(h: string): Color {
  const n = parseInt(h.replace('#', ''), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function toDate(d: Date | string | null | undefined): Date | null {
  if (!d) return null;
  if (d instanceof Date) return isNaN(d.getTime()) ? null : d;
  const x = new Date(/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T12:00:00` : d);
  return isNaN(x.getTime()) ? null : x;
}

export function formatDateFr(d: Date | string | null | undefined): string {
  const x = toDate(d);
  return x ? `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}` : '';
}

/** Retire accents/espaces spéciaux pour le contenu du QR code. */
function ascii(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, ' ');
}

function imageKind(b: Uint8Array): 'png' | 'jpg' | null {
  if (b.length > 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  return null; // WebP / HEIC / GIF… non supportés par pdf-lib
}

async function embedImage(doc: PDFDocument, bytes?: Uint8Array | null, label = 'image'): Promise<PDFImage | null> {
  if (!bytes || bytes.length === 0) return null;
  try {
    const kind = imageKind(bytes);
    if (kind === 'png') return await doc.embedPng(bytes);
    if (kind === 'jpg') return await doc.embedJpg(bytes);
    console.warn(`[fiche] ${label} : format non supporté (utiliser PNG ou JPEG) — ignoré.`);
  } catch (e) {
    console.warn(`[fiche] ${label} illisible — ignoré.`, e);
  }
  return null;
}

function qrMatrix(text: string): boolean[][] {
  const qr = qrcode(0, 'M');
  qr.addData(ascii(text));
  qr.make();
  const n = qr.getModuleCount();
  const m: boolean[][] = [];
  for (let r = 0; r < n; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < n; c++) row.push(qr.isDark(r, c));
    m.push(row);
  }
  return m;
}

/* ───────────────────────────── GÉNÉRATEUR ───────────────────────────── */

export async function generateFicheAdhesion(
  data: FicheData,
  assets: FicheAssets,
  options: FicheOptions = {},
): Promise<Uint8Array> {
  const org: OrgConfig = { ...DEFAULT_ORG, ...options.org };
  const th: ThemeConfig = { ...DEFAULT_THEME, ...options.theme };
  const C = {
    navy: hex(th.navy), orange: hex(th.orange), grey: hex(th.grey), line: hex(th.line),
    soft: hex(th.soft), ink: hex(th.ink), white: rgb(1, 1, 1),
  };

  const doc = await PDFDocument.create();
  const issued = toDate(data.date) ?? new Date();
  const dateFr = formatDateFr(issued);
  doc.setTitle(`Fiche d'adhésion ${data.reference}`);
  doc.setAuthor("Mutuelle d'Assistance Le Garrot");
  doc.setCreator('Mutuelle Le Garrot — génération automatique');
  doc.setProducer('pdf-lib');

  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ital = await doc.embedFont(StandardFonts.HelveticaOblique);

  const logo = await embedImage(doc, assets.logo, 'logo');
  const stampImg = await embedImage(doc, assets.stamp, 'cachet');
  const presSigImg = await embedImage(doc, assets.presidentSignature, 'signature du président');
  const memberSigImg = await embedImage(doc, data.signature?.image, "signature de l'adhérent");

  /* ── texte : nettoyage pour l'encodage WinAnsi des polices standard ── */
  const clean = (font: PDFFont, s: string | null | undefined): string => {
    if (!s) return '';
    const base = String(s)
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[\u00A0\u202F\u2009]/g, ' ')
      .replace(/[\u2010\u2011\u2012]/g, '-')
      .replace(/\s{2,}/g, ' ')
      .trim();
    let out = '';
    for (const ch of base) {
      try { font.widthOfTextAtSize(ch, 10); out += ch; } catch { out += '?'; }
    }
    return out;
  };
  const tw = (font: PDFFont, s: string, size: number) => font.widthOfTextAtSize(s, size);

  const fitOneLine = (font: PDFFont, s: string, size: number, maxW: number, minSize = 7): { s: string; size: number } => {
    let sz = size;
    while (tw(font, s, sz) > maxW && sz > minSize) sz -= 0.4;
    if (tw(font, s, sz) <= maxW) return { s, size: sz };
    let t = s;
    while (t.length > 1 && tw(font, t + '…', sz) > maxW) t = t.slice(0, -1);
    return { s: t + '…', size: sz };
  };

  const wrap = (font: PDFFont, s: string, size: number, maxW: number, maxLines = 99): string[] => {
    const words = s.split(' ').filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    const push = (l: string) => { lines.push(l); };
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (tw(font, test, size) <= maxW) { cur = test; continue; }
      if (cur) push(cur);
      if (tw(font, w, size) <= maxW) { cur = w; continue; }
      // mot trop long : coupe par caractères
      let part = '';
      for (const ch of w) {
        if (tw(font, part + ch, size) > maxW && part) { push(part); part = ch; } else part += ch;
      }
      cur = part;
    }
    if (cur) push(cur);
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      let last = kept[maxLines - 1];
      while (last.length > 1 && tw(font, last + '…', size) > maxW) last = last.slice(0, -1);
      kept[maxLines - 1] = last + '…';
      return kept;
    }
    return lines.length ? lines : [''];
  };

  /* ── état de mise en page ── */
  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0; // haut du prochain élément

  const drawText = (s: string, x: number, yy: number, size: number, font: PDFFont, color: Color) =>
    page.drawText(s, { x, y: yy, size, font, color });
  const drawTextRight = (s: string, xr: number, yy: number, size: number, font: PDFFont, color: Color) =>
    page.drawText(s, { x: xr - tw(font, s, size), y: yy, size, font, color });
  const drawTextCenter = (s: string, xc: number, yy: number, size: number, font: PDFFont, color: Color) =>
    page.drawText(s, { x: xc - tw(font, s, size) / 2, y: yy, size, font, color });

  const roundRect = (x: number, yTop: number, w: number, h: number, r: number, fill: Color, border?: Color, bw = 0.8) => {
    const d = `M ${r},0 H ${w - r} A ${r},${r} 0 0 1 ${w},${r} V ${h - r} A ${r},${r} 0 0 1 ${w - r},${h} H ${r} A ${r},${r} 0 0 1 0,${h - r} V ${r} A ${r},${r} 0 0 1 ${r},0 Z`;
    page.drawSvgPath(d, { x, y: yTop, color: fill, borderColor: border, borderWidth: border ? bw : 0 });
  };
  const rect = (x: number, yBottom: number, w: number, h: number, color: Color) =>
    page.drawRectangle({ x, y: yBottom, width: w, height: h, color });
  const hline = (x1: number, x2: number, yy: number, color: Color, thickness: number) =>
    page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, color, thickness });

  const circleOps = (cx: number, cy: number, r: number) => {
    const k = 0.5523 * r;
    return [
      moveTo(cx + r, cy),
      appendBezierCurve(cx + r, cy + k, cx + k, cy + r, cx, cy + r),
      appendBezierCurve(cx - k, cy + r, cx - r, cy + k, cx - r, cy),
      appendBezierCurve(cx - r, cy - k, cx - k, cy - r, cx, cy - r),
      appendBezierCurve(cx + k, cy - r, cx + r, cy - k, cx + r, cy),
      closePath(),
    ];
  };

  /* ── pages, en-têtes, pieds de page ── */
  const watermark = () => {
    if (!logo) return;
    const w = 300, h = (logo.height / logo.width) * w;
    page.drawImage(logo, { x: PAGE_W / 2 - w / 2, y: PAGE_H / 2 - h / 2 - 10, width: w, height: h, opacity: 0.05 });
  };

  const bands = (top: boolean) => {
    if (top) {
      rect(0, PAGE_H - 10, PAGE_W, 10, C.navy);
      rect(0, PAGE_H - 10, 130, 10, C.orange);
    }
  };

  const headerFirst = () => {
    bands(true);
    if (logo) {
      const lh = 67.5, lw = (logo.width / logo.height) * lh;
      page.drawImage(logo, { x: M, y: PAGE_H - 92, width: lw, height: lh });
    }
    drawText(org.line1, M + 78, PAGE_H - 50, 15.5, bold, C.navy);
    drawText(org.line2, M + 78, PAGE_H - 67, 15.5, bold, C.orange);
    drawText(clean(reg, org.tagline), M + 78, PAGE_H - 80, 7.6, reg, C.grey);
    const bx = PAGE_W - M - 150;
    roundRect(bx, PAGE_H - 32, 150, 50, 6, C.soft);
    rect(bx, PAGE_H - 82, 3, 50, C.orange);
    drawText('RÉFÉRENCE DOSSIER', bx + 12, PAGE_H - 45, 6.5, bold, C.grey);
    drawText(clean(bold, data.reference), bx + 12, PAGE_H - 61, 14, bold, C.navy);
    drawText(`Établie le ${dateFr}`, bx + 12, PAGE_H - 74, 7.2, reg, C.grey);
    hline(M, PAGE_W - M, PAGE_H - 100, C.navy, 0.8);
    drawTextCenter(clean(bold, data.title ?? "FICHE OFFICIELLE D'ADHÉSION"), PAGE_W / 2, PAGE_H - 124, 17, bold, C.navy);
    y = PAGE_H - 150;
  };

  const headerNext = () => {
    bands(true);
    if (logo) {
      const lh = 34, lw = (logo.width / logo.height) * lh;
      page.drawImage(logo, { x: M, y: PAGE_H - 56, width: lw, height: lh });
    }
    drawText(org.footerName, M + 44, PAGE_H - 34, 10, bold, C.navy);
    drawText("Fiche officielle d'adhésion — suite", M + 44, PAGE_H - 46, 7.5, reg, C.grey);
    drawTextRight(clean(bold, data.reference), PAGE_W - M, PAGE_H - 34, 10.5, bold, C.navy);
    drawTextRight(dateFr, PAGE_W - M, PAGE_H - 46, 7.5, reg, C.grey);
    hline(M, PAGE_W - M, PAGE_H - 62, C.navy, 0.8);
    y = PAGE_H - 82;
  };

  const addPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    watermark();
    if (pages.length === 1) headerFirst(); else headerNext();
  };

  /** S'assure qu'il reste `h` points ; sinon, nouvelle page. */
  const ensure = (h: number): boolean => {
    if (y - h < BOTTOM) { addPage(); return true; }
    return false;
  };

  const drawFooters = () => {
    const n = pages.length;
    pages.forEach((p, i) => {
      page = p;
      hline(M, M + 60, 52, C.orange, 1.2);
      hline(M + 60, PAGE_W - M, 52, C.navy, 0.6);
      drawText(org.footerName, M, 40, 7, bold, C.navy);
      drawText(clean(reg, org.footerNotice), M, 30, 6.6, reg, C.grey);
      drawText(clean(reg, org.footerLegal), M, 20, 6.6, reg, C.grey);
      drawTextRight(clean(reg, `${data.reference}  ·  Édité le ${dateFr}`), PAGE_W - M, 40, 6.6, reg, C.grey);
      drawTextRight(`Page ${i + 1} / ${n}`, PAGE_W - M, 30, 6.6, reg, C.grey);
      rect(0, 0, PAGE_W, 6, C.navy);
      rect(PAGE_W - 130, 0, 130, 6, C.orange);
    });
  };

  /* ── en-tête de section ── */
  const sectionHeader = (num: number, title: string) => {
    roundRect(M, y, 16, 16, 3, C.navy);
    drawTextCenter(String(num), M + 8, y - 11.4, 8.5, bold, C.white);
    const t = clean(bold, title).toUpperCase();
    drawText(t, M + 23, y - 11.4, 9.2, bold, C.navy);
    hline(M + 23 + tw(bold, t, 9.2) + 8, PAGE_W - M, y - 8.2, C.orange, 1.4);
    y -= 26;
  };

  /* ── champ « libellé / ligne / valeur » ── */
  const drawField = (f: Field, x: number, w: number, top: number) => {
    const lineY = top - 24;
    drawText(clean(bold, f.label).toUpperCase(), x, top - 7, 6.3, bold, C.grey);
    hline(x, x + w, lineY, C.line, 0.6);
    const v = clean(reg, f.value);
    if (v) {
      const fit = fitOneLine(reg, v, VALUE_SIZE, w - 6);
      drawText(fit.s, x + 3, lineY + 3.6, fit.size, reg, C.ink);
    }
  };

  /* ── blocs latéraux ── */
  const drawPhoto = async (bytes: Uint8Array | null | undefined, cx: number, cy: number) => {
    page.drawCircle({ x: cx, y: cy, size: 48, color: C.navy });
    page.drawCircle({ x: cx, y: cy, size: 47, borderColor: C.orange, borderWidth: 2 });
    page.drawCircle({ x: cx, y: cy, size: 45, color: C.white });
    const img = await embedImage(doc, bytes, 'photo');
    if (!img) {
      page.drawCircle({ x: cx, y: cy, size: 43, color: C.soft });
      drawTextCenter('PHOTO', cx, cy - 3, 9, bold, C.grey);
      return;
    }
    const s = Math.max(86 / img.width, 86 / img.height);
    const w = img.width * s, h = img.height * s;
    const x = cx - w / 2;
    const yb = cy - 43 - (h - 86) * 0.8; // cadrage biaisé vers le haut (visage)
    page.pushOperators(pushGraphicsState(), ...circleOps(cx, cy, 43), clip(), endPath());
    page.drawImage(img, { x, y: yb, width: w, height: h });
    page.pushOperators(popGraphicsState());
  };

  const drawQr = (text: string, caption: string, xRight: number, top: number) => {
    const m = qrMatrix(text);
    const n = m.length, size = 58, cell = size / n;
    const x0 = xRight - size, y0 = top - 6 - size;
    roundRect(x0 - 5, top, size + 10, size + 22, 4, C.white, C.line, 0.6);
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!m[r][c]) { c++; continue; }
        let e = c;
        while (e < n && m[r][e]) e++;
        rect(x0 + c * cell, y0 + (n - 1 - r) * cell, (e - c) * cell + 0.15, cell + 0.15, C.navy);
        c = e;
      }
    }
    const cap = fitOneLine(reg, clean(reg, caption), 5.6, size + 6, 4);
    drawTextCenter(cap.s, x0 + size / 2, y0 - 9, cap.size, reg, C.grey);
  };

  /* ── SECTION « champs » ── */
  const drawFieldsSection = async (sec: FieldsSection, num: number) => {
    const side = sec.side;
    const sideW = side ? (side.type === 'photo' ? 100 : 80) : 0;
    const sideH = side ? (side.type === 'photo' ? 100 : 82) : 0;
    ensure(26 + Math.max(sideH, ROW_H));
    sectionHeader(num, sec.title);

    const sideTop = y;
    const sideBottom = y - sideH;
    let sideActive = !!side;
    if (side?.type === 'photo') await drawPhoto(side.image, PAGE_W - M - 50, sideTop - 52);
    if (side?.type === 'qr') drawQr(side.text, side.caption ?? 'VÉRIFICATION', PAGE_W - M - 5, sideTop - 2);

    const fields = sec.fields;
    let i = 0;
    while (i < fields.length) {
      if (y - ROW_H < BOTTOM) {
        addPage();
        sectionHeader(num, `${sec.title} (suite)`);
        sideActive = false;
      }
      const narrow = sideActive && y > sideBottom + 6;
      const availW = narrow ? CW - sideW - 16 : CW;
      const gap = 14;
      // grille de colonnes FIXE dans toute la section (alignement propre sous la photo / le QR)
      const colW = ((side ? CW - sideW - 16 : CW) - gap) / 2;
      const f = fields[i++];
      if (f.full) {
        drawField(f, M, availW, y);
      } else {
        drawField(f, M, colW, y);
        if (i < fields.length && !fields[i].full) drawField(fields[i++], M + colW + gap, colW, y);
      }
      y -= ROW_H;
    }
    if (sideActive && y > sideBottom) y = sideBottom;
    y -= 12;
  };

  /* ── SECTION « tableau » (personnes couvertes, ayants droit…) ── */
  const drawTableSection = (sec: TableSection, num: number) => {
    const numbered = sec.numbered !== false;
    const cols = sec.columns;
    const NUMW = 24;
    const totalWeight = cols.reduce((s, c) => s + (c.weight ?? 1), 0);
    const avail = CW - (numbered ? NUMW : 0);
    const widths = cols.map((c) => (avail * (c.weight ?? 1)) / totalWeight);
    const PAD = 6, SZ = 9.2, LH = 11.2;
    const title = sec.title + (sec.showCount === false ? '' : ` (${sec.rows.length})`);

    const colHeader = () => {
      rect(M, y - 16, CW, 16, C.soft);
      hline(M, PAGE_W - M, y - 16, C.navy, 0.8);
      let x = M;
      if (numbered) { drawText('N°', x + PAD, y - 10.8, 6.4, bold, C.navy); x += NUMW; }
      cols.forEach((c, k) => {
        drawText(clean(bold, c.label).toUpperCase(), x + PAD, y - 10.8, 6.4, bold, C.navy);
        x += widths[k];
      });
      y -= 16;
    };

    ensure(26 + 16 + 24);
    sectionHeader(num, title);
    colHeader();

    if (sec.rows.length === 0) {
      ensure(24);
      drawText(clean(ital, sec.emptyText ?? 'Aucune personne déclarée.'), M + PAD, y - 14, 8.5, ital, C.grey);
      hline(M, PAGE_W - M, y - 22, C.line, 0.6);
      y -= 22;
    }

    sec.rows.forEach((row, idx) => {
      const cells = cols.map((c, k) => wrap(reg, clean(reg, row[c.key]) || '—', SZ, widths[k] - 2 * PAD, 3));
      const nLines = Math.max(...cells.map((l) => l.length));
      const rowH = Math.max(22, nLines * LH + 10);
      if (y - rowH < BOTTOM) {
        addPage();
        sectionHeader(num, `${sec.title} (suite)`);
        colHeader();
      }
      if (idx % 2 === 1) rect(M, y - rowH, CW, rowH, C.soft);
      let x = M;
      if (numbered) { drawText(String(idx + 1), x + PAD, y - 13.5, SZ, bold, C.navy); x += NUMW; }
      cells.forEach((lines, k) => {
        lines.forEach((ln, li) => {
          const isEmpty = ln === '—';
          drawText(ln, x + PAD, y - 13.5 - li * LH, SZ, reg, isEmpty ? C.grey : C.ink);
        });
        x += widths[k];
      });
      hline(M, PAGE_W - M, y - rowH, C.line, 0.6);
      y -= rowH;
    });
    y -= 14;
  };

  /* ── SIGNATURES + CACHET ── */
  const fit = (img: PDFImage, bw: number, bh: number) => {
    const s = Math.min(bw / img.width, bh / img.height);
    return { w: img.width * s, h: img.height * s };
  };

  const drawSignatures = () => {
    const engLines = wrap(reg, clean(reg, org.engagement), 6.8, CW);
    const engH = engLines.length * 9 + 12;
    const bh = 112;
    ensure(engH + bh + 4);
    engLines.forEach((ln, i) => drawText(ln, M, y - 7 - i * 9, 6.8, reg, C.grey));
    y -= engH;

    const top = y;
    const bw = (CW - 16) / 2;
    const xs = [M, M + bw + 16];
    xs.forEach((x0, i) => {
      roundRect(x0, top, bw, bh, 6, C.white, C.line, 0.8);
      roundRect(x0, top, bw, 16, 6, C.navy);
      rect(x0, top - 16, bw, 8, C.navy);
      drawTextCenter(clean(bold, i === 0 ? org.memberBoxTitle : org.presidentBoxTitle), x0 + bw / 2, top - 11.3, 7, bold, C.white);
    });

    // — adhérent —
    const mx = xs[0];
    drawText(clean(reg, org.memberMention), mx + 14, top - 34, VALUE_SIZE, reg, C.ink);
    if (memberSigImg) {
      const f = fit(memberSigImg, bw - 40, 44);
      page.drawImage(memberSigImg, { x: mx + 20, y: top - 82 + (44 - f.h) / 2, width: f.w, height: f.h });
    }
    const sg = data.signature;
    const placeDate = [sg?.place ? `Fait à ${clean(reg, sg.place)}` : '', sg?.signedAt ? `le ${formatDateFr(sg.signedAt)}` : '']
      .filter(Boolean).join(', ');
    if (placeDate) drawText(placeDate, mx + 14, top - bh + 24, 8.2, reg, C.ink);
    drawText(clean(reg, org.memberCaption), mx + 14, top - bh + 9, 6.5, reg, C.grey);

    // — président + cachet —
    const px = xs[1];
    if (presSigImg) {
      const f = fit(presSigImg, 120, 64);
      page.drawImage(presSigImg, { x: px + 14, y: top - 92 + (64 - f.h) / 2, width: f.w, height: f.h });
    }
    if (stampImg) {
      const size = 72, ang = -6;
      const cx = px + bw - 14 - size / 2, cy = top - 24 - size / 2 - 2;
      const r = (ang * Math.PI) / 180;
      const ox = -size / 2, oy = -size / 2;
      page.drawImage(stampImg, {
        x: cx + ox * Math.cos(r) - oy * Math.sin(r),
        y: cy + ox * Math.sin(r) + oy * Math.cos(r),
        width: size, height: size, rotate: degrees(ang),
      });
    }
    drawText('Signature', px + 14, top - bh + 9, 6.5, reg, C.grey);
    drawTextRight('Cachet de la Mutuelle', px + bw - 14, top - bh + 9, 6.5, reg, C.grey);
    y -= bh + 6;
  };

  /* ── assemblage ── */
  addPage();
  let n = 0;
  for (const sec of data.sections) {
    n++;
    if (sec.kind === 'fields') await drawFieldsSection(sec, n);
    else drawTableSection(sec, n);
  }
  drawSignatures();
  drawFooters();

  return await doc.save();
}
