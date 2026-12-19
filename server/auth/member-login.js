import postgres from "postgres";
import { createHash, createHmac, randomBytes, scryptSync } from "node:crypto";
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
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ ok: false, error: "Origine non autorisée pour ce service." });
  if (req.method === "OPTIONS") return req.headers.origin ? res.status(204).end() : res.status(403).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Méthode non autorisée." });
  if (!req.headers.origin) return res.status(403).json({ ok: false, error: "Origine non autorisée pour ce service." });
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) return res.status(415).json({ ok: false, error: "Format de requête non pris en charge." });

  const numero = String(req.body?.numero || "").trim().toUpperCase();
  let telephone = String(req.body?.telephone || "").replace(/\D/g, "");
  if (telephone.length === 10 && telephone.startsWith("0")) telephone = "225" + telephone;
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(numero) || telephone.length < 8 || telephone.length > 15) {
    return res.status(400).json({ ok: false, error: "Renseignez un identifiant membre et un numéro de téléphone valides." });
  }

  try {
    const sql = getDatabase();
    const forwarded = req.headers["x-forwarded-for"];
    const ip = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
    const ipKey = hash("garrot-member-ip:" + ip);
    const pairKey = hash("garrot-member-pair:" + numero + ":" + telephone);
    const referenceKey = hash("garrot-member-reference:" + numero);
    const [match] = await sql.unsafe(
      "WITH ip_limit AS (" +
        "INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at) " +
        "VALUES ($1,now(),1,now()) ON CONFLICT (key_hash) DO UPDATE SET " +
        "attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END, " +
        "window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
        "updated_at=now() RETURNING attempt_count" +
      "), pair_limit AS (" +
        "INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at) " +
        "VALUES ($2,now(),1,now()) ON CONFLICT (key_hash) DO UPDATE SET " +
        "attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END, " +
        "window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
        "updated_at=now() RETURNING attempt_count" +
      "), reference_limit AS (" +
        "INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at) " +
        "VALUES ($3,now(),1,now()) ON CONFLICT (key_hash) DO UPDATE SET " +
        "attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END, " +
        "window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
        "updated_at=now() RETURNING attempt_count" +
      "), matched_member AS (" +
        "SELECT a.id,a.numero,a.user_id FROM public.adhesions a WHERE upper(a.numero)=$4 AND a.archive_at IS NULL " +
        "AND a.statut <> 'archivee' AND (" +
          "regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g')=$5 OR " +
          "regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g')=$5 OR " +
          "regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g')=$5" +
        ") AND (a.user_id IS NULL OR NOT EXISTS (" +
          "SELECT 1 FROM public.user_roles ur WHERE ur.user_id=a.user_id " +
          "AND ur.role::text IN ('admin','bureau','super_admin')" +
        ")) LIMIT 1" +
      ") " +
      "SELECT matched_member.id,matched_member.numero,matched_member.user_id, " +
      "(ip_limit.attempt_count<=25 AND pair_limit.attempt_count<=5 AND reference_limit.attempt_count<=12) AS allowed " +
      "FROM ip_limit CROSS JOIN pair_limit CROSS JOIN reference_limit LEFT JOIN matched_member ON true",
      [ipKey, pairKey, referenceKey, numero, telephone],
    );
    if (!match?.allowed) {
      console.warn("[GARROT_AUTH_RATE_LIMIT] member-login", { ipHash: hash(ip).slice(0, 12), referenceHash: hash(numero).slice(0, 12) });
      res.setHeader("Retry-After", "900");
      return res.status(429).json({ ok: false, error: "Trop de tentatives. Réessayez dans quelques minutes." });
    }
    if (!match.id) return res.status(401).json({ ok: false, error: "Identifiant membre ou numéro de téléphone incorrect." });

    const authSecret = process.env.GARROT_MEMBER_AUTH_SECRET || process.env.DATABASE_URL;
    if (!authSecret) throw new Error("MEMBER_AUTH_SECRET_MISSING");
    const authReference = String(match.numero || numero).trim().toUpperCase();
    const email = "m-" + hash("garrot-member-email:" + authReference).slice(0, 28) + "@members.legarrot.ci";
    const password = createHmac("sha256", authSecret)
      .update("garrot-member-account:" + authReference)
      .digest("base64url") + "G9!";

    if (match.user_id) {
      const salt = randomBytes(16).toString("hex");
      const passwordHash = scryptSync(password, salt, 64, {
        N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2,
      }).toString("hex");
      await sql.begin(async (tx) => {
        await tx.unsafe(
          'UPDATE neon_auth."user" SET email=$2,"emailVerified"=true,"updatedAt"=now() WHERE id=$1',
          [match.user_id, email],
        );
        await tx.unsafe(
          'UPDATE neon_auth.account SET password=$2,"updatedAt"=now() WHERE "userId"=$1 AND "providerId"=\'credential\'',
          [match.user_id, salt + ":" + passwordHash],
        );
      });
    } else {
      await sql.unsafe(
        'UPDATE neon_auth."user" SET "emailVerified"=true,"updatedAt"=now() WHERE lower(email)=lower($1)',
        [email],
      );
    }
    return res.status(200).json({ ok: true, email, password });
  } catch (error) {
    console.error("Member access verification failed", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ ok: false, error: "La vérification est momentanément indisponible. Réessayez." });
  }
}
