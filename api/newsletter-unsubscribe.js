import postgres from "postgres";
export default async function handler(req, res) {
  const token = typeof req.query?.token === "string" ? req.query.token : "";
  if (!/^[a-f0-9]{64}$/i.test(token) || !process.env.DATABASE_URL) return res.status(400).send("Lien de désinscription invalide.");
  const db = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 3, connect_timeout: 8, prepare: false });
  try {
    const rows = await db.unsafe("update public.newsletter_abonnes set statut = 'desinscrit', unsubscribe_token_hash = null, updated_at = now() where unsubscribe_token_hash = encode(digest($1, 'sha256'), 'hex') returning id", [token]);
    if (!rows.length) return res.status(404).send("Ce lien a déjà été utilisé ou n’est plus valide.");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send("<!doctype html><html lang='fr'><meta charset='utf-8'><meta name='viewport' content='width=device-width'><title>Désinscription — LE GARROT</title><body style='font:16px Arial,sans-serif;max-width:600px;margin:12vh auto;padding:24px;color:#10275a'><h1>Désinscription confirmée</h1><p>Votre adresse a été retirée de la lettre d’information de LE GARROT.</p><a href='/actualites'>Retour aux actualités</a></body></html>");
  } catch (error) { console.error("Newsletter unsubscribe failed", error instanceof Error ? error.message : "unknown"); return res.status(500).send("La désinscription n’a pas pu être effectuée."); }
  finally { await db.end({ timeout: 3 }); }
}
