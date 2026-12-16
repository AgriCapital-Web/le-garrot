import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign } from "node:crypto";
import { createClient } from "@neon/neon-js/supabase";
import postgres from "postgres";

const b64url = (value) => Buffer.from(value).toString("base64url");
const fromB64url = (value) => Buffer.from(value, "base64url");

function hkdfExtract(salt, inputKeyMaterial) {
  return createHmac("sha256", salt).update(inputKeyMaterial).digest();
}

function hkdfExpand(pseudorandomKey, info, length) {
  const chunks = [];
  let previous = Buffer.alloc(0);
  let counter = 1;
  let size = 0;
  while (size < length) {
    previous = createHmac("sha256", pseudorandomKey)
      .update(Buffer.concat([previous, Buffer.from(info), Buffer.from([counter])]))
      .digest();
    chunks.push(previous);
    size += previous.length;
    counter += 1;
  }
  return Buffer.concat(chunks).subarray(0, length);
}

export function isAllowedPushEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return host === "fcm.googleapis.com"
      || host === "updates.push.services.mozilla.com"
      || host === "push.services.mozilla.com"
      || host === "web.push.apple.com"
      || host === "api.push.apple.com"
      || host.endsWith(".notify.windows.com")
      || host.endsWith(".push.services.mozilla.com")
      || host.endsWith(".push.apple.com");
  } catch {
    return false;
  }
}

export async function authenticateRequest(req) {
  const authorization = req.headers.authorization || req.headers.Authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) return null;

  const authUrl = process.env.NEON_AUTH_URL || process.env.VITE_NEON_AUTH_URL;
  const dataApiUrl = process.env.NEON_DATA_API_URL || process.env.VITE_NEON_DATA_API_URL;
  if (!authUrl || !dataApiUrl) throw new Error("Configuration d’authentification indisponible.");

  const client = createClient({
    auth: { url: authUrl, allowAnonymous: true, persistSession: false, autoRefreshToken: false },
    dataApi: { url: dataApiUrl },
  });
  const { data, error } = await client.auth.getUser(match[1]);
  if (error || !data?.user?.id) return null;
  return { id: data.user.id };
}

export async function withDatabase(callback) {
  if (!process.env.DATABASE_URL) throw new Error("Base de données indisponible.");
  const sql = postgres(process.env.DATABASE_URL, {
    max: 1,
    idle_timeout: 5,
    connect_timeout: 8,
    prepare: false,
  });
  try {
    return await callback(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export async function hasGarrotCommAccess(sql, userId) {
  const [row] = await sql`
    SELECT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.app_roles ar
        ON ar.role_key = ur.role::text AND ar.active = true
      JOIN public.app_role_permissions arp
        ON arp.role_id = ar.id
      WHERE ur.user_id = ${userId}::uuid
        AND arp.permission_key = 'garrot_comm.access'
    ) AS allowed
  `;
  return row?.allowed === true;
}

function vapidToken(endpoint) {
  const publicKey = fromB64url(process.env.VAPID_PUBLIC_KEY || "");
  const privateScalar = fromB64url(process.env.VAPID_PRIVATE_KEY || "");
  if (publicKey.length !== 65 || publicKey[0] !== 4 || privateScalar.length !== 32) {
    throw new Error("Les clés VAPID du serveur ne sont pas correctement configurées.");
  }

  const privateKey = createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: b64url(publicKey.subarray(1, 33)),
      y: b64url(publicKey.subarray(33, 65)),
      d: b64url(privateScalar),
    },
    format: "jwk",
  });
  const header = b64url(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const payload = b64url(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: process.env.VAPID_SUBJECT || "https://legarrot.ci",
  }));
  const input = header + "." + payload;
  const signature = sign("sha256", Buffer.from(input), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });
  return input + "." + b64url(signature);
}

export async function sendWebPush(subscription, payload) {
  if (!isAllowedPushEndpoint(subscription.endpoint)) throw new Error("Point de terminaison push non autorisé.");
  const userPublicKey = fromB64url(subscription.p256dh || "");
  const authSecret = fromB64url(subscription.auth || "");
  if (userPublicKey.length !== 65 || userPublicKey[0] !== 4 || authSecret.length !== 16) {
    throw new Error("Abonnement push invalide.");
  }

  const serverKey = createECDH("prime256v1");
  serverKey.generateKeys();
  const serverPublicKey = serverKey.getPublicKey();
  const sharedSecret = serverKey.computeSecret(userPublicKey);
  const authPrk = hkdfExtract(authSecret, sharedSecret);
  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0"),
    userPublicKey,
    serverPublicKey,
  ]);
  const inputKeyMaterial = hkdfExpand(authPrk, keyInfo, 32);
  const salt = randomBytes(16);
  const prk = hkdfExtract(salt, inputKeyMaterial);
  const contentKey = hkdfExpand(prk, "Content-Encoding: aes128gcm\0", 16);
  const nonce = hkdfExpand(prk, "Content-Encoding: nonce\0", 12);
  const cipher = createCipheriv("aes-128-gcm", contentKey, nonce);
  const plaintext = Buffer.concat([Buffer.from(JSON.stringify(payload)), Buffer.from([2])]);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);
  const body = Buffer.concat([
    salt,
    recordSize,
    Buffer.from([serverPublicKey.length]),
    serverPublicKey,
    encrypted,
  ]);

  const endpoint = new URL(subscription.endpoint);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "vapid t=" + vapidToken(endpoint.href) + ", k=" + process.env.VAPID_PUBLIC_KEY,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "90",
      Urgency: payload.kind === "call" ? "high" : "normal",
    },
    body,
  });
  return response.status;
}
