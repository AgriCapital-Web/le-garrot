import memberLogin from "../server/auth/member-login.js";
import resolveIdentifier from "../server/auth/resolve-identifier.js";
import createBureauUser from "../server/auth/create-bureau-user.js";
import reactivateBureauUser from "../server/auth/reactivate-bureau-user.js";

export const config = { maxDuration: 20 };

const handlers = {
  "member-login": memberLogin,
  "resolve-identifier": resolveIdentifier,
  "create-bureau-user": createBureauUser,
  "reactivate-bureau-user": reactivateBureauUser,
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  const action = String(req.query?.action ?? req.query?.path ?? "").trim();
  const route = handlers[action];
  if (!route) return res.status(404).json({ error: "Route d’authentification introuvable." });
  return route(req, res);
}
