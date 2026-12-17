import createBureauUser from "../../server/auth/create-bureau-user.js";
import hashPassword from "../../server/auth/hash-password.js";
import memberLogin from "../../server/auth/member-login.js";
import reactivateBureauUser from "../../server/auth/reactivate-bureau-user.js";
import resolveIdentifier from "../../server/auth/resolve-identifier.js";
import { applyOriginHeaders } from "../../server/origin-policy.js";
export const config = { maxDuration: 20 };
const handlers = {
  "create-bureau-user": createBureauUser,
  "hash-password": hashPassword,
  "member-login": memberLogin,
  "reactivate-bureau-user": reactivateBureauUser,
  "resolve-identifier": resolveIdentifier,
};
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  if (req.method === "OPTIONS") return res.status(204).end();
  const action = String(req.query?.action || "");
  const selected = handlers[action];
  if (!selected) return res.status(404).json({ error: "Route d’authentification introuvable." });
  return selected(req, res);
}
