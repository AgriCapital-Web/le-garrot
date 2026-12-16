import postgres from "postgres";
import { createHash } from "node:crypto";

const ORIGINS = new Set([
  "https://legarrot.ci",
  "https://www.legarrot.ci",
  "https://legarrot.agricapital.ci",
]);
const MODEL = "openai/gpt-5-mini";
let database;

function getDatabase() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");
  if (!database) database = postgres(process.env.DATABASE_URL, {
    max: 1, idle_timeout: 20, connect_timeout: 10, prepare: false,
  });
  return database;
}
const hash = (value) => createHash("sha256").update(value).digest("hex");

async function rateLimit(sql, key, maximum) {
  const [row] = await sql.unsafe(
    "INSERT INTO public.api_rate_limits AS limits (key_hash, window_started_at, attempt_count, updated_at) " +
    "VALUES ($1, now(), 1, now()) ON CONFLICT (key_hash) DO UPDATE SET " +
    "attempt_count = CASE WHEN limits.window_started_at < now() - interval '15 minutes' THEN 1 ELSE limits.attempt_count + 1 END, " +
    "window_started_at = CASE WHEN limits.window_started_at < now() - interval '15 minutes' THEN now() ELSE limits.window_started_at END, " +
    "updated_at = now() RETURNING attempt_count",
    [key],
  );
  return Number(row?.attempt_count || 0) <= maximum;
}

const SYSTEM_PROMPT = `Tu es Garrot, l'assistant d'information officiel de la Mutuelle d'Assistance et de SolidaritÃ© LE GARROT, en CÃ´te d'Ivoire.
Tu rÃ©ponds en franÃ§ais clair, naturel, poli et concis. Tu aides Ã  comprendre les rÃ¨gles et Ã  trouver la¶»§q«^