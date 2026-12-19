import { callRpc } from "../bureau-access.js";
import { applyOriginHeaders } from "../origin-policy.js";

export const config = { maxDuration: 20 };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  const userId = String(req.body?.user_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return res.status(400).json({ error: "Compte invalide." });
  try {
    const email = await callRpc(req, "obtenir_email_compte_bureau", { _user_id: userId });
    if (typeof email !== "string" || !email.includes("@")) throw new Error("Adresse du compte introuvable.");
    return res.status(200).json({ ok: true, email });
  } catch (error) {
    console.error("[LE GARROT] Bureau account password reset:", error instanceof Error ? error.message : "unknown");
    return res.status(400).json({ error: error instanceof Error ? error.message : "Réinitialisation impossible." });
  }
}
