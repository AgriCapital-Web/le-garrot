import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const roots = ["src", "public", "dist"];
const textExtensions = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".json", ".html", ".css", ".svg", ".xml", ".webmanifest", ".txt", ".map"]);
const forbiddenNames = [
  "SUPABASE_SERVICE_ROLE_KEY", "KKIAPAY_PRIVATE_KEY", "KKIAPAY_SECRET",
  "RESEND_API_KEY", "BREVO_API_KEY", "VAPID_PRIVATE_KEY",
  "GARROT_MEMBER_AUTH_SECRET", "GARROT_ADMIN_BOOTSTRAP_TOKEN",
  "GARROT_BOOTSTRAP_ADMIN_PASSWORD", "GARROT_CRON_SECRET",
  "GARROT_CRON_SECRET_PREVIOUS", "SENDO_API_KEY", "SENNDO_API_KEY",
];
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\b(?:sk_live_|sk_test_|rk_live_|rk_test_|whsec_|xox[baprs]-)[A-Za-z0-9_-]{16,}/,
];
const jwtPattern = /\b(eyJ[A-Za-z0-9_-]{10,})\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\b/g;
const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    const info = statSync(path);
    if (info.isDirectory()) walk(path);
    else if (textExtensions.has(extname(path).toLowerCase())) files.push(path);
  }
}
for (const root of roots) walk(root);
const failures = [];
for (const file of files) {
  const content = readFileSync(file, "utf8");
  for (const name of forbiddenNames) if (content.includes(name)) failures.push(file + " expose une référence serveur interdite : " + name);
  for (const pattern of secretPatterns) if (pattern.test(content)) failures.push(file + " contient une empreinte de secret privé.");
  for (const match of content.matchAll(jwtPattern)) {
    try {
      const payload = JSON.parse(Buffer.from(match[2], "base64url").toString("utf8"));
      if (payload.role === "service_role" || payload.role === "supabase_admin") failures.push(file + " contient une clé JWT Supabase privilégiée.");
    } catch { /* Les chaînes qui ne sont pas des JWT valides sont ignorées. */ }
  }
}
if (failures.length) {
  process.stderr.write("ÉCHEC — frontière de sécurité client :\n" + failures.join("\n") + "\n");
  process.exit(1);
}
process.stdout.write("OK — aucun secret serveur, clé privée ou JWT privilégié dans le code ou le bundle client.\n");
