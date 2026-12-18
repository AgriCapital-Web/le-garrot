import { isAllowedOrigin } from "../server/origin-policy.js";

export const config = { api: { bodyParser: false }, maxDuration: 30 };

const allowedMethods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
const hopByHopHeaders = new Set([
  "connection", "content-length", "host", "keep-alive", "origin", "referer",
  "transfer-encoding", "upgrade", "accept-encoding", "x-forwarded-host",
  "x-forwarded-proto", "x-forwarded-for",
]);

function requestOrigin(req) {
  const forwardedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  if (!forwardedHost || !["http", "https"].includes(forwardedProto)) return null;
  return forwardedProto + "://" + forwardedHost;
}

function readPath(req) {
  const raw = Array.isArray(req.query?.path) ? req.query.path.join("/") : String(req.query?.path || "");
  const path = raw.replace(/^\/+/, "");
  let decoded;
  try { decoded = decodeURIComponent(path); } catch { return null; }
  if (!decoded || decoded.includes("\\") || decoded.includes(String.fromCharCode(0)) || decoded.split("/").some((part) => part === "." || part === "..")) return null;
  return decoded;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error("AUTH_BODY_TOO_LARGE");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function upstreamHeaders(req, upstreamOrigin) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers || {})) {
    const key = name.toLowerCase();
    if (hopByHopHeaders.has(key) || value == null) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : String(value));
  }
  headers.set("origin", upstreamOrigin);
  headers.set("referer", upstreamOrigin + "/");
  return headers;
}

function rewriteCookie(cookie) {
  let value = cookie.replace(/;\s*Domain=[^;]+/ig, "");
  if (/;\s*Path=[^;]+/i.test(value)) value = value.replace(/;\s*Path=[^;]+/i, "; Path=/api/neon-auth");
  else value += "; Path=/api/neon-auth";
  return value;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Vary", "Origin, Cookie");
  if (!allowedMethods.has(req.method || "")) return res.status(405).json({ error: "Méthode non autorisée." });

  const origin = String(req.headers.origin || "");
  const site = String(req.headers["sec-fetch-site"] || "");
  if ((origin && !isAllowedOrigin(origin, req)) || site === "cross-site") {
    return res.status(403).json({ error: "Origine non autorisée." });
  }
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method || "") && !origin) {
    return res.status(403).json({ error: "Origine requise pour cette opération." });
  }
  if (req.method === "OPTIONS") return res.status(204).end();

  const authBase = String(process.env.VITE_NEON_AUTH_URL || "").replace(/\/+$/, "");
  if (!authBase) return res.status(503).json({ error: "Service d’authentification indisponible." });
  let base;
  try { base = new URL(authBase); } catch { return res.status(503).json({ error: "Configuration d’authentification invalide." }); }
  if (base.protocol !== "https:") return res.status(503).json({ error: "Configuration d’authentification invalide." });

  const path = readPath(req);
  if (!path) return res.status(400).json({ error: "Chemin d’authentification invalide." });
  const currentOrigin = requestOrigin(req);
  if (!currentOrigin) return res.status(400).json({ error: "Origine de requête indisponible." });

  const incoming = new URL(req.url || "/", currentOrigin);
  const query = new URLSearchParams(incoming.searchParams);
  query.delete("path");
  const target = new URL(path, authBase + "/");
  target.search = query.toString();

  try {
    const headers = upstreamHeaders(req, base.origin);
    const init = { method: req.method, headers, redirect: "manual" };
    if (!["GET", "HEAD"].includes(req.method || "")) init.body = await readBody(req);
    const upstream = await fetch(target, init);

    res.status(upstream.status);
    const responseType = upstream.headers.get("content-type");
    if (responseType) res.setHeader("Content-Type", responseType);
    const authJwt = upstream.headers.get("set-auth-jwt");
    if (authJwt) res.setHeader("set-auth-jwt", authJwt);
    const cacheControl = upstream.headers.get("cache-control");
    if (cacheControl) res.setHeader("Cache-Control", cacheControl);
    const location = upstream.headers.get("location");
    if (location) {
      try {
        const redirect = new URL(location, authBase + "/");
        if (redirect.origin === base.origin && redirect.pathname.startsWith(base.pathname)) {
          const relative = redirect.pathname.slice(base.pathname.length).replace(/^\/+/, "");
          res.setHeader("Location", currentOrigin + "/api/neon-auth/" + relative + redirect.search + redirect.hash);
        } else {
          res.setHeader("Location", location);
        }
      } catch { res.setHeader("Location", location); }
    }
    const cookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
    if (cookies.length) res.setHeader("Set-Cookie", cookies.map(rewriteCookie));
    const body = Buffer.from(await upstream.arrayBuffer());
    return res.status(upstream.status).send(body);
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_BODY_TOO_LARGE") return res.status(413).json({ error: "Requête d’authentification trop volumineuse." });
    console.error("[LE GARROT] Neon Auth proxy:", error instanceof Error ? error.message : "unknown");
    return res.status(502).json({ error: "Le service d’authentification est momentanément inaccessible." });
  }
}
