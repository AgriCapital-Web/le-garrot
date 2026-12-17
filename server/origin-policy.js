const STATIC_ORIGINS = new Set([
  "https://legarrot.ci",
  "https://www.legarrot.ci",
  "https://legarrot.agricapital.ci",
  "https://legarrot.vercel.app",
]);
function normalizeHost(value) {
  const raw = String(value || "").trim();
  try { return new URL(raw.includes("://") ? raw : "https://" + raw).host.toLowerCase(); }
  catch { return raw.toLowerCase(); }
}
/** Origines explicitement connues ou strictement identiques à l'hôte de la requête. */
export function isAllowedOrigin(origin, req) {
  if (!origin) return true;
  let parsed;
  try { parsed = new URL(origin); if (parsed.origin !== origin || parsed.username || parsed.password) return false; }
  catch { return false; }
  if (parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname)) return true;
  if (parsed.protocol !== "https:") return false;
  if (STATIC_ORIGINS.has(parsed.origin)) return true;
  const configured = String(process.env.LE_GARROT_ALLOWED_ORIGINS || "").split(",").map((v) => v.trim()).filter(Boolean);
  if (configured.includes(parsed.origin)) return true;
  const hosts = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL, req?.headers?.["x-forwarded-host"], req?.headers?.host]
    .flatMap((v) => Array.isArray(v) ? v : [v]).map(normalizeHost).filter(Boolean);
  return hosts.includes(parsed.host.toLowerCase());
}
export function applyOriginHeaders(req, res) {
  const origin = String(req.headers.origin || "");
  res.setHeader("Vary", "Origin");
  if (!isAllowedOrigin(origin, req)) return false;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept");
  }
  return true;
}
