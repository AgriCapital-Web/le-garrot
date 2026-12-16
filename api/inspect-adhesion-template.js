import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import sharp from "sharp";

function decodeAscii85(input) {
  const source = input.replace(/\s/g, "").replace(/~>$/, "");
  const output = [];
  for (let i = 0; i < source.length;) {
    if (source[i] === "z") { output.push(0, 0, 0, 0); i++; continue; }
    const remain = Math.min(5, source.length - i);
    let value = 0n;
    for (let j = 0; j < 5; j++) value = value * 85n + BigInt(j < remain ? source.charCodeAt(i + j) - 33 : 84);
    const bytes = [Number((value >> 24n) & 255n), Number((value >> 16n) & 255n), Number((value >> 8n) & 255n), Number(value & 255n)];
    output.push(...bytes.slice(0, remain - 1));
    i += remain;
  }
  return Buffer.from(output);
}
function getObject(source, id) {
  const match = source.match(new RegExp("(?:^|\\n)" + id + "\\s+0\\s+obj([\\s\\S]*?)endobj"));
  if (!match) throw new Error("PDF object missing: " + id);
  return match[1];
}
function decodeStream(body) {
  const match = body.match(/stream[ \\t]*\\r?\\n?([\\s\\S]*?)\\r?\\nendstream/);
  if (!match) throw new Error("PDF stream missing");
  let data = Buffer.from(match[1], "latin1");
  if (body.includes("/ASCII85Decode")) data = decodeAscii85(data.toString("latin1"));
  if (body.includes("/FlateDecode")) data = zlib.inflateSync(data);
  return data;
}
export default async function handler(req, res) {
  if (req.query.token !== "garrot-pdf-inspect-20261216") return res.status(404).end();
  try {
    const file = path.join(process.cwd(), "public", "Fiche_Adhesion_GAR-00003 (1).pdf");
    const pdf = fs.readFileSync(file);
    const source = pdf.toString("latin1");
    const pageStream = decodeStream(getObject(source, 32)).toString("latin1");
    const imageDefs = [
      { id: 3, mask: 4, width: 1240, height: 1269 },
      { id: 5, mask: 6, width: 680, height: 680 },
      { id: 8, mask: 9, width: 874, height: 876 },
      { id: 10, mask: 11, width: 720, height: 480 }
    ];
    const images = [];
    for (const item of imageDefs) {
      const rgb = decodeStream(getObject(source, item.id));
      const alpha = decodeStream(getObject(source, item.mask));
      const preview = await sharp(rgb, { raw: { width: item.width, height: item.height, channels: 3 } })
        .joinChannel(alpha, { raw: { width: item.width, height: item.height, channels: 1 } })
        .resize({ width: 480, withoutEnlargement: true })
        .jpeg({ quality: 58 })
        .toBuffer();
      images.push({ id: item.id, width: item.width, height: item.height, image: preview.toString("base64") });
    }
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ pageStream, images });
  } catch (error) {
    console.error("PDF inspection failed", error);
    res.status(500).json({ error: String(error?.message || error) });
  }
}
