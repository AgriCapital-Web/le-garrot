import { randomBytes, scryptSync } from "node:crypto";

export const config = { maxDuration: 10 };
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  const password = String(req.body?.password || "");
  if (password.length < 8 || password.length > 128) return res.status(400).json({ error: "Le mot de passe doit contenir entre 8 et 128 caractères." });
  try {
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }).toString("hex");
    return res.status(200).json({ password_hash: salt + ":" + hash });
  } catch {
    return res.status(500).json({ error: "Le chiffrement du mot de passe a échoué." });
  }
}
