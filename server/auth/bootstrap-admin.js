import postgres from "postgres";
import { timingSafeEqual } from "node:crypto";

export const config = { maxDuration: 20 };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") return res.status(405).json({ error: "Méthode non autorisée." });
  if (process.env.VERCEL_ENV !== "production") return res.status(404).json({ error: "Route introuvable." });

  const expected = String(process.env.GARROT_ADMIN_BOOTSTRAP_TOKEN || "");
  const supplied = String(req.query?.token || new URL(req.url || "/", "http://localhost").searchParams.get("token") || "");
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  if (!expected || expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.status(404).json({ error: "Route introuvable." });
  }

  const email = String(process.env.GARROT_ADMIN_BOOTSTRAP_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.GARROT_BOOTSTRAP_ADMIN_PASSWORD || "");
  const authBase = String(process.env.VITE_NEON_AUTH_URL || "").replace(/\/+$/, "");
  const databaseUrl = String(process.env.DATABASE_URL || "");
  const username = "garrotadmin";
  if (!email || !password || !authBase || !databaseUrl) return res.status(503).json({ error: "Configuration initiale incomplète." });

  const sql = postgres(databaseUrl, { max: 1, prepare: false, connect_timeout: 10, idle_timeout: 5 });
  try {
    const [existing] = await sql`
      SELECT
        EXISTS (SELECT 1 FROM public.user_roles WHERE role::text = 'super_admin') AS has_super_admin,
        EXISTS (SELECT 1 FROM public.user_profiles WHERE lower(username) = ${username}) AS has_username,
        EXISTS (SELECT 1 FROM neon_auth."user" WHERE lower(email) = ${email}) AS has_email
    `;
    if (existing.has_super_admin || existing.has_username || existing.has_email) {
      return res.status(409).json({ error: "Le compte initial existe déjà ou la cible n’est pas vide." });
    }

    const signUpResponse = await fetch(authBase + "/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: new URL(authBase).origin },
      body: JSON.stringify({ name: username, email, password }),
      cache: "no-store",
    });
    const payload = await signUpResponse.json().catch(() => null);
    if (!signUpResponse.ok) return res.status(400).json({ error: payload?.message || payload?.error?.message || "Création du compte Neon Auth impossible." });
    const newUser = payload?.user || payload?.data?.user;
    if (!newUser?.id) return res.status(502).json({ error: "Neon Auth n’a pas retourné l’identifiant du compte." });

    await sql.begin(async (tx) => {
      await tx`
        INSERT INTO public.user_profiles (user_id, username, is_active, temporary_password_expires_at)
        VALUES (${newUser.id}, ${username}, false, now() + interval '10 minutes')
      `;
      await tx`
        INSERT INTO public.user_roles (user_id, role, force_password_change)
        VALUES (${newUser.id}, 'super_admin'::public.app_role, true)
      `;
    });

    return res.status(201).json({ ok: true, username, email, forcePasswordChange: true });
  } catch (error) {
    console.error("[LE GARROT] Initial admin bootstrap:", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ error: "Initialisation du compte administrateur impossible." });
  } finally {
    await sql.end({ timeout: 5 }).catch(() => undefined);
  }
}
