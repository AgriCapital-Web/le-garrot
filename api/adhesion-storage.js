import { issueSignedToken, presignUrl, parseStoreIdFromDelegationToken } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { isAllowedOrigin } from "../server/origin-policy.js";
export const config = { api: { bodyParser: false }, maxDuration: 30 };
const attempts = new Map();
const maxBytes = 10 * 1024 * 1024;
function storeConfig() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token || !token.startsWith("vercel_blob_rw_")) throw new Error("STOCKAGE_PRIVE_NON_CONFIGURE");
  const storeId = token.split("_").slice(3, -1).join("_").replace(/^store_/, "");
  if (!storeId) throw new Error("IDENTIFIANT_STOCKAGE_INVALIDE");
  return { token, storeId };
}
async function readBody(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > maxBytes) throw new Error("FILE_TOO_LARGE"); chunks.push(chunk); }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  const buffer = await readBody(req);
  try { return JSON.parse(buffer.toString("utf8") || "{}"); } catch { throw new Error("JSON_INVALIDE"); }
}
function isVercelBlobUrl(url) {
  // Vercel may issue either the zone apex or a store-specific subdomain.
  // Validate the URL returned by the trusted SDK without assuming a store prefix.
  return url.protocol === "https:" &&
    (url.hostname === "blob.vercel-storage.com" || url.hostname.endsWith(".blob.vercel-storage.com"));
}
function privateUrl(value, adhesionId) {
  const url = new URL(String(value || "").replace(/^private:/, ""));
  if (!isVercelBlobUrl(url)) throw new Error("DOCUMENT_PRIVE_INVALIDE");
  if (adhesionId && !url.pathname.startsWith("/le-garrot/adhesions/" + adhesionId + "/")) throw new Error("DOCUMENT_HORS_DOSSIER");
  return url;
}
async function verifierAccesAdhesion(authorization, adhesionId) {
  const dataUrl = process.env.NEON_DATA_API_URL;
  if (!authorization || !dataUrl) return false;
  const response = await fetch(dataUrl.replace(/\/$/, "") + "/adhesions?id=eq." + encodeURIComponent(adhesionId) + "&select=id", { headers: { Authorization: authorization, Accept: "application/json" } });
  if (!response.ok) return false;
  const rows = await response.json().catch(() => []);
  return Array.isArray(rows) && rows.length > 0;
}
async function handleUpload(req, res, body) {
  if (!isAllowedOrigin(String(req.headers.origin || ""), req)) return res.status(403).json({ error: "Origine non autorisée pour le téléversement." });
  const forwarded = req.headers["x-forwarded-for"];
  const ip = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const current = attempts.get(ip) || { start: Date.now(), count: 0 };
  if (Date.now() - current.start > 3600000) { current.start = Date.now(); current.count = 0; }
  current.count += 1; attempts.set(ip, current);
  if (current.count > 100) return res.status(429).json({ error: "Trop de téléversements depuis cet appareil. Réessayez plus tard." });
  const adhesionId = String(body.adhesionId || "");
  const contentType = String(body.contentType || "").toLowerCase();
  const size = Number(body.size || 0);
  if (!/^[0-9a-f-]{36}$/i.test(adhesionId)) return res.status(400).json({ error: "Identifiant du dossier invalide." });
  const authorization = String(req.headers.authorization || "");
  if (authorization) {
    if (!await verifierAccesAdhesion(authorization, adhesionId)) return res.status(403).json({ error: "Accès refusé à ce dossier." });
  } else if (body.publicUpload !== true) {
    return res.status(401).json({ error: "Connexion requise pour ce téléversement." });
  }
  if (!["application/pdf","image/jpeg","image/png","image/webp"].includes(contentType)) return res.status(415).json({ error: "Format non accepté. Utilisez JPG, PNG, WebP ou PDF." });
  if (!Number.isFinite(size) || size <= 0 || size > maxBytes) return res.status(413).json({ error: "Le fichier doit peser moins de 10 Mo." });
  const fileName = String(body.fileName || "document");
  const safeName = fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,90) || "document";
  const pathname = "le-garrot/adhesions/" + adhesionId + "/" + randomUUID() + "-" + safeName;
  const validUntil = Date.now() + 10 * 60 * 1000;
  const delegation = await issueSignedToken({ pathname, operations: ["put"], validUntil, allowedContentTypes: [contentType], maximumSizeInBytes: maxBytes });
  const { presignedUrl } = await presignUrl(delegation, { pathname, operation: "put", access: "private", validUntil });
  const uploadUrl = new URL(presignedUrl);
  // For PUT, Vercel Blob intentionally returns a control-plane URL on vercel.com.
  // The durable private object URL is instead derived from the signed delegation's
  // store ID; never persist the temporary upload endpoint as the document URL.
  if (uploadUrl.protocol !== "https:" || uploadUrl.hostname !== "vercel.com" ||
      !uploadUrl.pathname.startsWith("/api/blob/")) {
    console.error("[LE GARROT] Blob SDK returned an unexpected upload endpoint:", uploadUrl.hostname, uploadUrl.pathname);
    throw new Error("URL_STOCKAGE_INVALIDE");
  }
  const storeId = parseStoreIdFromDelegationToken(delegation.delegationToken);
  if (!/^[a-zA-Z0-9-]+$/.test(storeId)) throw new Error("IDENTIFIANT_STOCKAGE_INVALIDE");
  const documentKey = "private:https://" + storeId + ".private.blob.vercel-storage.com/" + pathname;
  return res.status(200).json({ url: presignedUrl, key: documentKey, contentType });
}
async function handleDownload(req, res, body) {
  const adhesionId = String(body.adhesionId || ""), authorization = String(req.headers.authorization || "");
  if (!/^[0-9a-f-]{36}$/i.test(adhesionId) || !String(body.key || "").startsWith("private:")) return res.status(400).json({ error: "Référence du document invalide." });
  if (!await verifierAccesAdhesion(authorization, adhesionId)) return res.status(403).json({ error: "Accès refusé à ce dossier." });
  const { token } = storeConfig(), url = privateUrl(body.key, adhesionId);
  const downloaded = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  if (!downloaded.ok) return res.status(downloaded.status === 404 ? 404 : 502).json({ error: "Le document privé est momentanément indisponible." });
  const bytes = Buffer.from(await downloaded.arrayBuffer());
  res.setHeader("Content-Type", downloaded.headers.get("content-type") || "application/octet-stream");
  res.setHeader("Content-Length", String(bytes.length)); res.setHeader("Cache-Control", "private, no-store, max-age=0"); res.setHeader("X-Content-Type-Options","nosniff");
  return res.status(200).send(bytes);
}
async function handleMemberPhoto(req, res, body) {
  const memberId = String(body.memberId || ""), authorization = String(req.headers.authorization || "");
  if (!/^[0-9a-f-]{36}$/i.test(memberId) || !authorization) return res.status(400).json({ error: "Membre introuvable." });
  const dataUrl = process.env.NEON_DATA_API_URL;
  if (!dataUrl) return res.status(503).json({ error: "Service de vérification indisponible." });
  const checked = await fetch(dataUrl.replace(/\/$/, "") + "/rpc/verifier_membre_public", { method: "POST", headers: { Authorization: authorization, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ _membre_id: memberId }) });
  if (!checked.ok) return res.status(404).json({ error: "Membre introuvable." });
  const member = await checked.json().catch(() => null), key = String(member?.photo_key || "");
  if (!key.startsWith("private:")) return res.status(200).json({ legacy: true });
  const { token } = storeConfig(), url = privateUrl(key);
  const downloaded = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  if (!downloaded.ok) return res.status(404).json({ error: "Photo indisponible." });
  const bytes = Buffer.from(await downloaded.arrayBuffer());
  res.setHeader("Content-Type", downloaded.headers.get("content-type") || "image/jpeg");
  res.setHeader("Content-Length", String(bytes.length)); res.setHeader("Cache-Control", "private, no-store, max-age=0"); res.setHeader("X-Content-Type-Options","nosniff");
  return res.status(200).send(bytes);
}

async function handleDeathPhoto(req, res, body) {
  const dossierId = String(body.dossierId || ""), authorization = String(req.headers.authorization || "");
  if (!/^[0-9a-f-]{36}$/i.test(dossierId) || !authorization) return res.status(400).json({ error: "Annonce introuvable." });
  const dataUrl = process.env.NEON_DATA_API_URL;
  if (!dataUrl) return res.status(503).json({ error: "Service de vérification indisponible." });
  const checked = await fetch(dataUrl.replace(/\/$/, "") + "/rpc/photo_deces_publique", {
    method: "POST",
    headers: { Authorization: authorization, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ _dossier_id: dossierId }),
  });
  if (!checked.ok) return res.status(404).json({ error: "Photo de l’annonce indisponible." });
  const key = String(await checked.json().catch(() => "") || "");
  if (!key.startsWith("private:")) return res.status(404).json({ error: "Photo de l’annonce indisponible." });
  const { token } = storeConfig(), url = privateUrl(key);
  const downloaded = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  if (!downloaded.ok) return res.status(404).json({ error: "Photo de l’annonce indisponible." });
  const bytes = Buffer.from(await downloaded.arrayBuffer());
  res.setHeader("Content-Type", downloaded.headers.get("content-type") || "image/jpeg");
  res.setHeader("Content-Length", String(bytes.length));
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).send(bytes);
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control","no-store, max-age=0");
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  if (!isAllowedOrigin(String(req.headers.origin || ""), req)) return res.status(403).json({ error: "Origine non autorisée." });
  const action = String(req.query?.action || "");
  try {
    const body = await readJson(req);
    if (action === "upload") return await handleUpload(req,res,body);
    if (action === "download") return await handleDownload(req,res,body);
    if (action === "member-photo") return await handleMemberPhoto(req,res,body);
    if (action === "death-photo") return await handleDeathPhoto(req,res,body);
    return res.status(404).json({ error: "Opération de stockage inconnue." });
  } catch (error) {
    if (error instanceof Error && error.message === "FILE_TOO_LARGE") return res.status(413).json({ error: "Le fichier dépasse la limite de 10 Mo." });
    if (error instanceof Error && error.message === "STOCKAGE_PRIVE_NON_CONFIGURE") return res.status(503).json({ error: "Le stockage privé n’est pas encore configuré." });
    console.error("[LE GARROT] Adhesion storage error:", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ error: "Le service de stockage a rencontré une erreur. Réessayez." });
  }
}
