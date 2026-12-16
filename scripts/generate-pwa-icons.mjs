import sharp from "sharp";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const source = resolve(root, "public/logo-le-garrot.png");
if (!existsSync(source)) throw new Error("Logo source missing: public/logo-le-garrot.png");
mkdirSync(resolve(root, "public"), { recursive: true });

async function createIcon(size, output, scale) {
  const logoSize = Math.round(size * scale);
  const logo = await sharp(source)
    .rotate()
    .resize(logoSize, logoSize, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();
  const offset = Math.round((size - logoSize) / 2);
  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: logo, left: offset, top: offset }])
    .png()
    .toFile(resolve(root, "public", output));
}

await Promise.all([
  createIcon(192, "pwa-icon-192.png", 0.78),
  createIcon(512, "pwa-icon-512.png", 0.78),
  createIcon(512, "pwa-icon-maskable-512.png", 0.62),
]);
console.log("PWA PNG icons generated from the official LE GARROT logo.");
