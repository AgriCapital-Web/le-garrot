import postgres from "postgres";
import { randomBytes, scryptSync } from "node:crypto";

const temporaryPassword = process.env.GARROT_BOOTSTRAP_ADMIN_PASSWORD;
if (!temporaryPassword) {
  console.log("[LE GARROT] Admin bootstrap skipped.");
  process.exit(0);
}
if (temporaryPassword.length < 12 || temporaryPassword.length > 128) {
  throw new Error("GARROT_BOOTSTRAP_ADMIN_PASSWORD must contain 12 to 128 characters.");
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for the admin bootstrap.");

const salt = randomBytes(16).toString("hex");
const digest = scryptSync(temporaryPassword, salt, 64, {
  N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2,
}).toString("hex");
const passwordHash = salt + ":" + digest;
const sql = postgres(process.env.DATABASE_URL, {
  max: 1, idle_timeout: 5, connect_timeout: 10, prepare: false,
});

try {
  const [admin] = await sql`
    SELECT u.id
    FROM neon_auth."user" u
    JOIN public.user_profiles p ON p.user_id = u.id
    WHERE lower(p.username) = 'garrotadmin'
    LIMIT 1
  `;
  if (!admin?.id) throw new Error("The garrotadmin account was not found in the target database.");

  await sql.begin(async (tx) => {
    const changed = await tx`
      UPDATE neon_auth.account
      SET password = ${passwordHash}, "updatedAt" = now()
      WHERE "userId" = ${admin.id} AND "providerId" = 'credential'
      RETURNING id
    `;
    if (changed.length !== 1) throw new Error("The credential account could not be initialized.");

    await tx`
      UPDATE neon_auth."user"
      SET "emailVerified" = true, "updatedAt" = now()
      WHERE id = ${admin.id}
    `;
    await tx`
      UPDATE public.user_profiles
      SET is_active = false,
          activation_token_hash = NULL,
          activation_expires_at = NULL,
          temporary_password_expires_at = now() + interval '7 days',
          temporary_password_used_at = NULL,
          activated_at = NULL,
          updated_at = now()
      WHERE user_id = ${admin.id}
    `;
    const role = await tx`
      UPDATE public.user_roles
      SET role = 'super_admin'::public.app_role,
          force_password_change = true
      WHERE user_id = ${admin.id}
      RETURNING user_id
    `;
    if (role.length !== 1) throw new Error("The super administrator role could not be confirmed.");
  });

  console.log("[LE GARROT] Temporary administrator credentials initialized; password change is mandatory at first login.");
} finally {
  await sql.end({ timeout: 5 });
}
