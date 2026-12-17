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
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  if (req.method === "OPTIONS") return res.status(204).end();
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

  const identifier = String(req.body?.identifier || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(identifier)) {
    return res.status(400).json({ error: "Nom d’utilisateur invalide." });
  }

  try {
    const sql = getDatabase();
    const forwarded = req.headers["x-forwarded-for"];
    const ip = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
    const ipKey = hash("garrot-ip:" + ip);
    const accountKey = hash("garrot-account:" + ip + ":" + identifier);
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
      "), account AS (" +
        'SELECT u.email FROM public.user_profiles p JOIN neon_auth."user" u ON u.id=p.user_id WHERE lower(p.username)=$3 LIMIT 1' +
      ") " +
      "SELECT account.email, (ip_limit.attempt_count<=20 AND account_limit.attempt_count<=8) AS allowed " +
      "FROM ip_limit CROSS JOIN account_limit LEFT JOIN account ON true",
      [ipKey, accountKey, identifier],
    );
    if (!result?.allowed) return res.status(429).json({ error: "Trop de tentatives. Réessayez dans quelques minutes." });
    if (!result.email) return res.status(404).json({ error: "Identifiant ou mot de passe incorrect." });
    return res.status(200).json({ email: result.email.toLowerCase() });
  } catch (error) {
    console.error("Username resolution failed", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ error: "La vérification du compte est temporairement indisponible." });
  }
}
