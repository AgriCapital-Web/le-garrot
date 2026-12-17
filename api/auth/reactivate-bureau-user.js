import handler from "../../server/auth/reactivate-bureau-user.js";
import { applyOriginHeaders } from "../../server/origin-policy.js";

export const config = { maxDuration: 20 };

export default async function route(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  if (req.method === "OPTIONS") return res.status(204).end();
  return handler(req, res);
}
