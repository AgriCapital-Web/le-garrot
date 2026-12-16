import { authenticateRequest, hasGarrotCommAccess, isAllowedPushEndpoint, withDatabase } from "../../server/push.js";

export const config = { maxDuration: 15 };

function bodyOf(req) {
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body && typeof req.body === "object" ? req.body : {};
}

export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "POST, DELETE");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  try {
    const user = await authenticateRequest(req);
    if (!user) return res.status(401).json({ error: "Session expirée. Reconnectez-vous." });
    const body = bodyOf(req);
    const subscription = body.subscription || body;
    const endpoint = typeof subscription.endpoint === "string" ? subscription.endpoint : "";

    if (!isAllowedPushEndpoint(endpoint)) {
      return res.status(400).json({ error: "Abonnement push invalide." });
    }

    if (req.method === "DELETE") {
      await withDatabase((sql) => sql`
        DELETE FROM public.push_subscriptions
        WHERE user_id = ${user.id}::uuid AND endpoint = ${endpoint}
      `);
      return res.status(200).json({ success: true });
    }

    const allowed = await withDatabase((sql) => hasGarrotCommAccess(sql, user.id));
    if (!allowed) return res.status(403).json({ error: "Accès Garrot_Comm non autorisé." });

    const p256dh = subscription.keys?.p256dh;
    const auth = subscription.keys?.auth;
    if (typeof p256dh !== "string" || typeof auth !== "string") {
      return res.status(400).json({ error: "Clés de chiffrement de l’appareil manquantes." });
    }

    await withDatabase((sql) => sql`
      INSERT INTO public.push_subscriptions
        (user_id, endpoint, p256dh, auth, user_agent, statut, created_at, updated_at)
      VALUES
        (${user.id}::uuid, ${endpoint}, ${p256dh}, ${auth}, ${String(req.headers["user-agent"] || "").slice(0, 500)}, 'actif', now(), now())
      ON CONFLICT (user_id, endpoint)
      DO UPDATE SET
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_agent = EXCLUDED.user_agent,
        statut = 'actif',
        updated_at = now()
    `);

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("[LE GARROT] Enregistrement push impossible:", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ error: "L’appareil n’a pas pu être enregistré pour les notifications." });
  }
}
