import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export default async function handler(req, res) {
  if (req.query.token !== "garrot-pdf-inspect-20261216") return res.status(404).end();
  try {
    const file = path.join(process.cwd(), "public", "Fiche_Adhesion_GAR-00003 (1).pdf");
    const pdf = fs.readFileSync(file);
    const preview = await sharp(pdf, { page: 0, density: 110 })
      .resize({ width: 720, withoutEnlargement: true })
      .jpeg({ quality: 65, mozjpeg: true })
      .toBuffer();
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ mime: "image/jpeg", image: preview.toString("base64") });
  } catch (error) {
    console.error("PDF preview failed", error);
    res.status(500).json({ error: String(error?.message || error) });
  }
}
