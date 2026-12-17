import postgres from "postgres";
import { createHash } from "node:crypto";
import { applyOriginHeaders } from "../origin-policy.js";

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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  if (req.method === "OPTIONS") return req.headers.origin ? res.status(204).end() : res.status(403).end();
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
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  if (!req.headers.origin) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) return res.status(415).json({ error: "Format de requête non pris en charge." });

  const identifier = String(req.body?.identifier || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(identifier)) {
    return res.status(400).json({ error: "Nom d’utilisateur invalide." });
  }

  try {
    const sql = getDatabase();
    const forwarded = req.headers["x-forwarded-for"];
    const ip = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
    const ipKey = hash("garrot-ip:" + ip);
    const accountIpKey = hash("garrot-account-ip:" + ip + ":" + identifier);
    const accountKey = hash("garrot-account:" + identifier);
    const [result] = await sql.unsafe(
      "WITH ip_limit AS (" +
        "INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at) " +
        "VALUES ($1,now(),1,now()) ON CONFLICT (key_hash) DO UPDATE SET " +
        "attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END, " +
        "window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
        "updated_at=now() RETURNING attempt_count" +
      "), account_limit AS (" +
        "INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at) " +
        "VALUES ($2,now(),1,now()) ON CONFLICT (key_hash) DO UPDATE SET " +
        "attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END, " +
        "window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
        "updated_at=now() RETURNING attempt_count" +
      "), account_global_limit AS (" +
        "INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at) " +
        "VALUES ($3,now(),1,now()) ON CONFLICT (key_hash) DO UPDATE SET " +
        "attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END, " +
        "window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
        "updated_at=now() RETURNING attempt_count" +
      "), account AS (" +
        'SELECT u.email FROM public.user_profiles p JOIN neon_auth."user" u ON u.id=p.user_id WHERE lower(p.username)=$4 LIMIT 1' +
      ") " +
      "SELECT account.email, (ip_limit.attempt_count<=20 AND account_limit.attempt_count<=8 AND account_global_limit.attempt_count<=12) AS allowed " +
      "FROM ip_limit CROSS JOIN account_limit CROSS JOIN account_global_limit LEFT JOIN account ON true",
      [ipKey, accountIpKey, accountKey, identifier],
    );
    if (!result?.allowed) {
      console.warn("[GARROT_AUTH_RATE_LIMIT] resolve-identifier", { ipHash: hash(ip).slice(0, 12), identifierHash: hash(identifier).slice(0, 12) });
      res.setHeader("Retry-After", "900");
      return res.status(429).json({ error: "Trop de tentatives. Réessayez dans quelques minutes." });
    }
    if (!result.email) return res.status(401).json({ error: "Identifiant ou mot de passe incorrect." });
    return res.status(200).json({ email: result.email.toLowerCase() });
  } catch (error) {
    console.error("Username resolution failed", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ error: "La vérification du compte est temporairement indisponible." });
  }
}
