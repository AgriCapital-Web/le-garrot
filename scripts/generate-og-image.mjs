import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const logoPath = resolve(root, "public/logo-le-garrot.png");
const outputPath = resolve(root, "public/og-image-share-v3.jpg");

const logo = await sharp(logoPath)
  .rotate()
  .resize({ width: 560, height: 574, fit: "contain", withoutEnlargement: false })
  .png()
  .toBuffer();

const background = Buffer.from(`
  <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#ffffff"/>
    <rect width="1200" height="12" fill="#0A1F5C"/>
    <rect y="618" width="1200" height="12" fill="#F28C00"/>
  </svg>
`);

await sharp(background)
  .composite([{ input: logo, left: 320, top: 28 }])
  .jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: "4:2:0" })
  .toFile(outputPath);

const result = await sharp(outputPath).metadata();
console.log(`Generated ${outputPath}: ${result.width}x${result.height}`);
