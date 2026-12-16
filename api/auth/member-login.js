import postgres from "postgres";
import { createHash, createHmac, randomBytes, scryptSync } from "node:crypto";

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
async function consommerLimites(sql, entries) {
  const values = entries.map((entry, index) => `($${index * 3 + 1}, $${index * 3 + 2}, $${index * 3 + 3})`).join(", ");
  const params = entries.flatMap((entry) => [entry.kind, entry.keyHash, entry.maximum]);
  const rows = await sql.unsafe(
    `WITH inputs(kind,key_hash,max_attempts) AS (VALUES ${values}),
    upserted AS (
      INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at)
      SELECT key_hash,now(),1,now() FROM inputs
      ON CONFLICT (key_hash) DO UPDATE SET
        attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END,
        window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END,
        updated_at=now()
      RETURNING key_hash,attempt_count
    )
    SELECT inputs.kind,upserted.attempt_count,inputs.max_attempts
    FROM inputs JOIN upserted USING (key_hash)`,
    params,
  );
  return rows.length === entries.length && rows.every((row) => Number(row.attempt_count) <= Number(row.max_attempts));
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
  if (origin && !ORIGINS.has(origin)) return res.status(403).json({ error: "Origine non autorisée." });
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  if (!origin || !ORIGINS.has(origin)) return res.status(403).json({ ok: false, error: "Origine non autorisée." });
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) return res.status(415).json({ ok: false, error: "Format de requête non pris en charge." });

  const numero = String(req.body?.numero || "").trim().toUpperCase();
  let telephone = String(req.body?.telephone || "").replace(/\D/g, "");
  if (telephone.length === 10 && telephone.startsWith("0")) telephone = "225" + telephone;
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(numero) || telephone.length < 8 || telephone.length > 15) {
    return res.status(400).json({ ok: false, error: "Renseignez un identifiant membre et un numéro de téléphone valides." });
  }

  try {
    const sql = getDatabase();
    const ip = getClientIp(req);
    const limitesRespectees = await consommerLimites(sql, [
      { kind: "ip", keyHash: hash("garrot-member-ip:" + ip), maximum: 40 },
      { kind: "pair", keyHash: hash("garrot-member-pair:" + numero + ":" + telephone), maximum: 5 },
      { kind: "reference", keyHash: hash("garrot-member-reference:" + numero), maximum: 12 },
    ]);
    if (!limitesRespectees) {
      console.warn("[GARROT_AUTH_RATE_LIMIT] member-login", { ipHash: hash(ip).slice(0, 12), referenceHash: hash(numero).slice(0, 12) });
      res.setHeader("Retry-After", "900");
      return res.status(429).json({ ok: false, error: "Trop de tentatives. Réessayez dans quelques minutes." });
    }

    const [match] = await sql.unsafe(
      "SELECT id,numero,user_id FROM public.adhesions WHERE upper(numero)=$1 AND archive_at IS NULL " +
      "AND statut <> 'archivee' AND (" +
      "regexp_replace(coalesce(telephone,''),'[^0-9]','','g')=$2 OR " +
      "regexp_replace(coalesce(whatsapp,''),'[^0-9]','','g')=$2 OR " +
      "regexp_replace(coalesce(telephone_secondaire,''),'[^0-9]','','g')=$2) LIMIT 1",
      [numero, telephone],
    );
    if (!match) {
      return res.status(401).json({ ok: false, error: "Identifiant membre ou numéro de téléphone incorrect." });
    }
    const authSecret = process.env.GARROT_MEMBER_AUTH_SECRET || process.env.DATABASE_URL;
    if (!authSecret) throw new Error("MEMBER_AUTH_SECRET_MISSING");
    const authReference = String(match.numero || numero).trim().toUpperCase();
    const email = "m-" + hash("garrot-member-email:" + authReference).slice(0, 28) + "@members.legarrot.ci";
    // Le couple identifiant + téléphone constitue la vérification forte du membre.
    // Les comptes techniques n'ont pas de boîte mail personnelle : on confirme
    // donc leur adresse interne après validation des deux données enregistrées.
    await sql.unsafe(
      'UPDATE neon_auth."user" SET "emailVerified"=true, "updatedAt"=now() WHERE lower(email)=lower($1)',
      [email],
    );
    const password = createHmac("sha256", authSecret)
      .update("garrot-member-account:" + authReference)
      .digest("base64url") + "G9!";
    const userId = match.user_id;
    if (userId) {
      const salt = randomBytes(16).toString("hex");
      const passwordHash = scryptSync(password, salt, 64, {
        N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2,
      }).toString("hex");
      await sql.begin(async (tx) => {
        await tx.unsafe(
          'UPDATE neon_auth."user" SET email=$2,"emailVerified"=true,"updatedAt"=now() WHERE id=$1',
          [userId, email],
        );
        await tx.unsafe(
          'UPDATE neon_auth.account SET password=$2,"updatedAt"=now() WHERE "userId"=$1 AND "providerId"=\'credential\'',
          [userId, salt + ":" + passwordHash],
        );
      });
    }
    return res.status(200).json({ ok: true, email, password });
  } catch (error) {
    console.error("Member access verification failed", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ ok: false, error: "La vérification est momentanément indisponible. Réessayez." });
  }
}
