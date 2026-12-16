import {
  authenticateRequest,
  hasGarrotCommAccess,
  isAllowedPushEndpoint,
  sendWebPush,
  withDatabase,
} from "../server/push.js";

export const config = { maxDuration: 30 };

function bodyOf(req) {
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body && typeof req.body === "object" ? req.body : {};
}

const isUuid = (value) => typeof value === "string"
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function subscribe(req, res, user) {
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
}

async function sendNotification(req, res, user) {
  const body = bodyOf(req);
  const kind = body.kind;
  if (kind !== "message" && kind !== "call") {
    return res.status(400).json({ error: "Type de notification invalide." });
  }
  const resourceId = kind === "message" ? body.messageId : body.meetingId;
  if (!isUuid(resourceId)) return res.status(400).json({ error: "Référence de notification invalide." });

  const result = await withDatabase(async (sql) => {
    if (!(await hasGarrotCommAccess(sql, user.id))) {
      return { forbidden: true, delivered: 0, expired: 0 };
    }

    let payload;
    let meetingId = null;
    if (kind === "message") {
      const [message] = await sql`
        SELECT m.id, COALESCE(p.username, 'Membre du Bureau') AS sender_name
        FROM public.garrot_comm_messages m
        JOIN public.garrot_comm_channels c ON c.id = m.channel_id
        LEFT JOIN public.user_profiles p ON p.user_id = m.author_id
        WHERE m.id = ${resourceId}::uuid
          AND m.author_id = ${user.id}::uuid
          AND c.slug = 'bureau-executif'
          AND m.deleted_at IS NULL
        LIMIT 1
      `;
      if (!message) return { notFound: true, delivered: 0, expired: 0 };
      payload = {
        kind: "message",
        title: "Garrot_Comm · Nouveau message",
        body: message.sender_name + " vous a écrit dans le Bureau Exécutif.",
        url: "/be/garrot-comm",
        tag: "garrot-message-" + message.id,
      };
    } else {
      const [meeting] = await sql`
        SELECT id, title, media_mode
        FROM public.garrot_comm_meetings
        WHERE id = ${resourceId}::uuid
          AND created_by = ${user.id}::uuid
          AND status = 'live'
        LIMIT 1
      `;
      if (!meeting) return { notFound: true, delivered: 0, expired: 0 };
      meetingId = meeting.id;
      const [profile] = await sql`
        SELECT username FROM public.user_profiles WHERE user_id = ${user.id}::uuid LIMIT 1
      `;
      payload = {
        kind: "call",
        title: "Appel entrant · LE GARROT",
        body: (profile?.username || "Le Bureau Exécutif") + " vous appelle · " + (meeting.media_mode === "audio" ? "Audio" : "Vidéo"),
        url: "/be/garrot-comm",
        meetingId: meeting.id,
        tag: "garrot-call-" + meeting.id,
      };
    }

    const subscriptions = await sql`
      SELECT DISTINCT ps.id, ps.endpoint, ps.p256dh, ps.auth
      FROM public.push_subscriptions ps
      JOIN public.user_roles ur ON ur.user_id = ps.user_id
      JOIN public.app_roles ar ON ar.role_key = ur.role::text AND ar.active = true
      JOIN public.app_role_permissions arp
        ON arp.role_id = ar.id AND arp.permission_key = 'garrot_comm.access'
      WHERE ps.statut = 'actif'
        AND ps.user_id <> ${user.id}::uuid
        AND (
          ${meetingId}::uuid IS NULL
          OR NOT EXISTS (
            SELECT 1
            FROM public.garrot_comm_participants gp
            WHERE gp.meeting_id = ${meetingId}::uuid
              AND gp.user_id = ps.user_id
              AND gp.left_at IS NULL
          )
        )
    `;

    let delivered = 0;
    let expired = 0;
    await Promise.all(subscriptions.map(async (subscription) => {
      try {
        const status = await sendWebPush(subscription, payload);
        if (status === 404 || status === 410) {
          expired += 1;
          await sql`
            UPDATE public.push_subscriptions
            SET statut = 'expire', updated_at = now()
            WHERE id = ${subscription.id}::uuid
          `;
        } else if (status >= 200 && status < 300) {
          delivered += 1;
        } else {
          console.warn("[LE GARROT] Push provider status:", status);
        }
      } catch (error) {
        console.warn("[LE GARROT] Envoi push non abouti:", error instanceof Error ? error.message : "unknown");
      }
    }));
    return { delivered, expired };
  });

  if (result.forbidden) return res.status(403).json({ error: "Accès Garrot_Comm non autorisé." });
  if (result.notFound) return res.status(404).json({ error: "Message ou appel introuvable." });
  return res.status(200).json({ success: true, ...result });
}

export default async function handler(req, res) {
  const operation = req.query?.operation;
  if (operation === "key") {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: "Méthode non autorisée." });
    }
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    if (!publicKey) return res.status(503).json({ error: "Notifications push indisponibles." });
    res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    return res.status(200).json({ publicKey });
  }

  if (operation !== "subscribe" && operation !== "send") {
    return res.status(404).json({ error: "Route push introuvable." });
  }
  const expectedMethod = operation === "subscribe" ? ["POST", "DELETE"] : ["POST"];
  if (!expectedMethod.includes(req.method)) {
    res.setHeader("Allow", expectedMethod.join(", "));
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  try {
    const user = await authenticateRequest(req);
    if (!user) return res.status(401).json({ error: "Session expirée. Reconnectez-vous." });
    if (operation === "subscribe") return await subscribe(req, res, user);
    return await sendNotification(req, res, user);
  } catch (error) {
    console.error("[LE GARROT] Opération push impossible:", error instanceof Error ? error.message : "unknown");
    return res.status(500).json({ error: "Le service de notifications n’a pas pu traiter la demande." });
  }
}
