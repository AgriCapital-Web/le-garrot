import { applyOriginHeaders } from "../server/origin-policy.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (!applyOriginHeaders(req, res)) {
    return res.status(403).json({ error: "Origine non autorisée." });
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Méthode non autorisée." });

  const supabaseUrl = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const supabaseAnonKey = String(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({ error: "Configuration du service d’authentification absente." });
  }

  let parsed;
  try {
    parsed = new URL(supabaseUrl);
  } catch {
    return res.status(503).json({ error: "URL du service d’authentification invalide." });
  }
  const localDevelopment = ["localhost", "127.0.0.1"].includes(parsed.hostname);
  if (parsed.protocol !== "https:" && !(localDevelopment && parsed.protocol === "http:")) {
    return res.status(503).json({ error: "Le service d’authentification doit utiliser HTTPS." });
  }

  return res.status(200).json({ supabaseUrl: parsed.origin, supabaseAnonKey });
}
