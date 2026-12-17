import { randomUUID } from "node:crypto";

export const config = { api: { bodyParser: false }, maxDuration: 30 };
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"]);
const maxBytes = 4.2 * 1024 * 1024;

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("FILE_TOO_LARGE");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  const authorization = req.headers.authorization;
  const dataUrl = process.env.NEON_DATA_API_URL || process.env.VITE_NEON_DATA_API_URL;
  const token = process.env.GARROT_PUBLIC_BLOB_READ_WRITE_TOKEN;
  if (!authorization || !dataUrl || !token) return res.status(503).json({ error: "Service de médias indisponible." });
  try {
    const permissionsResponse = await fetch(dataUrl.replace(/\/$/, "") + "/rpc/mes_permissions", {
      method: "POST",
      headers: { Authorization: authorization, "Content-Type": "application/json", Accept: "application/json" },
      body: "{}",
    });
    if (!permissionsResponse.ok) return res.status(403).json({ error: "Accès réservé au Bureau Exécutif autorisé." });
    const permissions = await permissionsResponse.json();
    if (!Array.isArray(permissions) || !permissions.includes("communication.manage")) return res.status(403).json({ error: "Accès réservé au Bureau Exécutif autorisé." });

    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    if (!allowedTypes.has(contentType)) return res.status(415).json({ error: "Format non accepté. Utilisez JPG, PNG, WebP, GIF, MP4 ou WebM." });
    const body = await readBody(req);
    if (!body.length) return res.status(400).json({ error: "Le fichier est vide." });

    const storeId = token.split("_").slice(3, -1).join("_").replace(/^store_/, "");
    if (!token.startsWith("vercel_blob_rw_") || !storeId) return res.status(503).json({ error: "Configuration du stockage invalide." });
    let fileName = String(req.headers["x-file-name"] || "media");
    try { fileName = decodeURIComponent(fileName); } catch { /* nom conservé */ }
    const safeName = fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "media";
    const pathname = "le-garrot/actualites/" + randomUUID() + "-" + safeName;
    const uploadUrl = new URL("https://vercel.com/api/blob/");
    uploadUrl.searchParams.set("pathname", pathname);
    const uploaded = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: "Bearer " + token,
        "x-api-version": "12",
        "x-api-blob-request-id": storeId + ":" + Date.now() + ":" + randomUUID(),
        "x-vercel-blob-store-id": storeId,
        "x-api-blob-request-attempt": "0",
        "x-vercel-blob-access": "public",
        "x-content-type": contentType,
        "x-add-random-suffix": "1",
        "x-cache-control-max-age": "31536000",
        "x-content-length": String(body.length),
      },
      body,
    });
    const result = await uploaded.json().catch(() => ({}));
    if (!uploaded.ok || !result.url) {
      console.error("[LE GARROT] Blob upload failed:", uploaded.status);
      return res.status(502).json({ error: "Le stockage du média a refusé le téléversement." });
    }
    return res.status(201).json({ url: result.url, pathname: result.pathname, contentType: result.contentType });
  } catch (error) {
    if (error instanceof Error && error.message === "FILE_TOO_LARGE") return res.status(413).json({ error: "Le fichier dépasse 4,2 Mo. Réduisez sa taille avant de recommencer." });
    console.error("[LE GARROT] Article media upload failed:", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ error: "Le téléversement du média a échoué." });
  }
}
