function firstHeader(value) { return Array.isArray(value) ? value[0] : value; }
function normalizeHost(value) {
  const raw = String(value || "").split(",")[0].trim();
  if (!raw) return "";
  try { return new URL(raw.includes("://") ? raw : "https://" + raw).host.toLowerCase(); }
  catch { return ""; }
}
/** Same-origin strict, but domain-agnostic: the current request host is the only authority. */
export function isAllowedOrigin(origin, req) {
  if (!origin) return true;
  let parsed;
  try { parsed = new URL(origin); if (parsed.origin !== origin || parsed.username || parsed.password) return false; }
  catch { return false; }
  if (parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname)) return true;
  if (parsed.protocol !== "https:") return false;
  const requestHost = normalizeHost(firstHeader(req?.headers?.["x-forwarded-host"]) || firstHeader(req?.headers?.host));
  return Boolean(requestHost && parsed.host.toLowerCase() === requestHost);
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
