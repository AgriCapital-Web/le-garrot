import postgres from "postgres";
import { createHash } from "node:crypto";

const ORIGINS = new Set([
  "https://legarrot.ci",
  "https://www.legarrot.ci",
  "https://legarrot.agricapital.ci",
]);

let database;
function getDatabase() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");
  if (!database) database = postgres(process.env.DATABASE_URL, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
  return database;
}

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}
function getClientIp(req) {
  const real = String(req.headers["x-real-ip"] || "").trim();
  if (real) return real.slice(0, 64);
  const forwarded = req.headers["x-forwarded-for"];
  const first = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return first.slice(0, 64) || "unknown";
}
function setSecurityHeaders(res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
}

async function consommerLimite(sql, key, maximum) {
  const query = "INSERT INTO public.api_rate_limits AS limits " +
    "(key_hash, window_started_at, attempt_count, updated_at) " +
    "VALUES ($1, now(), 1, now()) " +
    "ON CONFLICT (key_hash) DO UPDATE SET " +
    "attempt_count = CASE WHEN limits.window_started_at < now() - interval '15 minutes' THEN 1 ELSE limits.attempt_count + 1 END, " +
    "window_started_at = CASE WHEN limits.window_started_at < now() - interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
    "updated_at = now() RETURNING attempt_count";
  const [row] = await sql.unsafe(query, [key]);
  return Number(row?.attempt_count || 0) <= maximum;
}

export default async function handler(req, res) {
  const origin = String(req.headers.origin || "");
  setSecurityHeaders(res);
  res.setHeader("Vary", "Origin");

  if (origin && ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return origin && ORIGINS.has(origin) ? res.status(204).end() : res.status(403).end();
  if (req.method === "GET") {
    try {
      const [row] = await getDatabase().unsafe(
        'SELECT to_regclass(\'public.api_rate_limits\') IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_profiles p JOIN neon_auth."user" u ON u.id = p.user_id) AS ready'
      );
      if (!row?.ready) return res.status(503).json({ ok: false });
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(503).json({ ok: false });
    }
  }
  if (origin && !ORIGINS.has(origin)) return res.status(403).json({ error: "Origine non autorisée." });
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  if (!origin || !ORIGINS.has(origin)) return res.status(403).json({ error: "Origine non autorisée." });
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) return res.status(415).json({ error: "Format de requête non pris en charge." });

  const identifier = String(req.body?.identifier || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(identifier)) {
    return res.status(400).json({ error: "Nom d’utilisateur invalide." });
  }

  try {
    const sql = getDatabase();
    const ip = getClientIp(req);
    const ipKey = hash("garrot-ip:" + ip);
    const accountIpKey = hash("garrot-account-ip:" + ip + ":" + identifier);
    const accountKey = hash("garrot-account:" + identifier);

    const ipAllowed = await consommerLimite(sql, ipKey, 30);
    const accountIpAllowed = await consommerLimite(sql, accountIpKey, 8);
    const accountAllowed = await consommerLimite(sql, accountKey, 12);
    if (!ipAllowed || !accountIpAllowed || !accountAllowed) {
      console.warn("[GARROT_AUTH_RATE_LIMIT] resolve-identifier", { ipHash: hash(ip).slice(0, 12), identifierHash: hash(identifier).slice(0, 12) });
      res.setHeader("Retry-After", "900");
      return res.status(429).json({ error: "Trop de tentatives. Réessayez dans quelques minutes." });
    }

    const query = "SELECT u.email FROM public.user_profiles p " +
      'JOIN neon_auth."user" u ON u.id = p.user_id ' +
      "WHERE lower(p.username) = $1 LIMIT 1";
    const [account] = await sql.unsafe(query, [identifier]);
    if (!account?.email) {
      return res.status(401).json({ error: "Identifiant ou mot de passe incorrect." });
    }
    return res.status(200).json({ email: account.email.toLowerCase() });
  } catch (error) {
    console.error("Username resolution failed", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ error: "La vérification du compte est temporairement indisponible." });
  }
}
