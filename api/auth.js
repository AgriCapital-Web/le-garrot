import memberLogin from "../server/auth/member-login.js";
import resolveIdentifier from "../server/auth/resolve-identifier.js";
import createBureauUser from "../server/auth/create-bureau-user.js";
import hashPassword from "../server/auth/hash-password.js";
import reactivateBureauUser from "../server/auth/reactivate-bureau-user.js";
import { applyOriginHeaders } from "../server/origin-policy.js";

export const config = { maxDuration: 20 };

const handlers = {
  "member-login": memberLogin,
  "resolve-identifier": resolveIdentifier,
  "create-bureau-user": createBureauUser,
  "hash-password": hashPassword,
  "reactivate-bureau-user": reactivateBureauUser,
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (!applyOriginHeaders(req, res)) return res.status(403).json({ error: "Origine non autorisée pour ce service." });
  const action = String(req.query?.action || new URL(req.url || "/", "http://localhost").searchParams.get("action") || "");
  const route = handlers[action];
  if (!route) return res.status(404).json({ error: "Route d’authentification introuvable." });
  if (req.method === "OPTIONS") return res.status(204).end();
  return route(req, res);
}
