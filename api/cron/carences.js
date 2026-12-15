import postgres from "postgres";

export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Méthode non autorisée." });
  const secret = process.env.CRON_SECRET;
  const authorization = req.headers.authorization;
  if (!secret || authorization !== "Bearer " + secret) {
    return res.status(401).json({ error: "Accès non autorisé." });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: "Base de données indisponible." });
  }
  const sql = postgres(process.env.DATABASE_URL, {
    max: 1, idle_timeout: 5, connect_timeout: 10, prepare: false,
  });
  try {
    const [result] = await sql`select public.preparer_notifications_carence() as notifications_creees`;
    return res.status(200).json({
      success: true,
      notifications_creees: Number(result?.notifications_creees ?? 0),
      executed_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Garrot carence cron failed", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ error: "Le traitement automatique des échéances a échoué." });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
