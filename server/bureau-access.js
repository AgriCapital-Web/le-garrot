import { createHash, randomBytes, scryptSync } from "node:crypto";
import { isAllowedOrigin } from "./origin-policy.js";

const TEMP_PASSWORD = "Legarrot";
function passwordHash(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }).toString("hex");
  return salt + ":" + hash;
}
function activationToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
}
function baseUrl(req) {
  const origin = String(req.headers.origin || "");
  if (origin && isAllowedOrigin(origin, req)) return new URL(origin).origin;
  const forwardedHost = req.headers["x-forwarded-host"];
  const host = String(Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost || req.headers.host || "").split(",")[0].trim();
  if (!host) throw new Error("PUBLIC_ORIGIN_UNAVAILABLE");
  const forwardedProto = req.headers["x-forwarded-proto"];
  const proto = String(Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto || "https").split(",")[0].trim().toLowerCase();
  const scheme = proto === "http" && ["localhost", "127.0.0.1"].includes(host.split(":")[0]) ? "http" : "https";
  return new URL(scheme + "://" + host).origin;
}
async function sendAccessEmail({ to, username, activationUrl }) {
  const from = process.env.LE_GARROT_MAIL_FROM;
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172b4d"><h2 style="color:#10275a">Accès au Bureau Exécutif — LE GARROT</h2><p>Votre compte du Bureau Exécutif a été créé.</p><p><b>Nom d’utilisateur :</b> ${username}</p><p><b>Mot de passe temporaire :</b> Legarrot</p><p>Ce mot de passe est valable pendant 10 minutes et ne peut être utilisé qu’une seule fois.</p><p><a href="${activationUrl}" style="display:inline-block;background:#10275a;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Activer mon compte</a></p><p>Le lien individuel est valable 10 minutes. Après connexion, vous devrez définir votre mot de passe personnel et compléter votre profil.</p><p>LE GARROT — Bureau Exécutif</p></div>`;
  const text = `Votre compte LE GARROT est prêt.\nNom d’utilisateur : ${username}\nMot de passe temporaire : Legarrot (10 minutes, une seule utilisation).\nLien d’activation : ${activationUrl}\nVous devez choisir un nouveau mot de passe et compléter votre profil.`;
  if (!from) return { sent: false, reason: "LE_GARROT_MAIL_FROM_MISSING" };
  if (process.env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", { method:"POST", headers:{ Authorization:"Bearer "+process.env.RESEND_API_KEY, "Content-Type":"application/json" }, body:JSON.stringify({ from, to:[to], subject:"Vos accès au Bureau Exécutif — LE GARROT", html, text }) });
    if (response.ok) return { sent:true };
    const body = await response.text().catch(()=> "");
    return { sent:false, reason:"RESEND_"+response.status+" "+body.slice(0,180) };
  }
  if (process.env.BREVO_API_KEY) {
    const match = from.match(/^(.*?)<([^>]+)>$/);
    const sender = match ? { name:match[1].trim().replace(/["']/g,""), email:match[2].trim() } : { name:"LE GARROT", email:from.trim() };
    const response = await fetch("https://api.brevo.com/v3/smtp/email", { method:"POST", headers:{ "api-key":process.env.BREVO_API_KEY, "Content-Type":"application/json", Accept:"application/json" }, body:JSON.stringify({ sender, to:[{email:to}], subject:"Vos accès au Bureau Exécutif — LE GARROT", htmlContent:html, textContent:text }) });
    if (response.ok) return { sent:true };
    const body = await response.text().catch(()=> "");
    return { sent:false, reason:"BREVO_"+response.status+" "+body.slice(0,180) };
  }
  return { sent:false, reason:"MAIL_PROVIDER_NOT_CONFIGURED" };
}
async function callRpc(req, name, args) {
  const dataUrl = process.env.NEON_DATA_API_URL || process.env.VITE_NEON_DATA_API_URL;
  const authorization = req.headers.authorization;
  if (!dataUrl || !authorization) throw new Error("AUTH_OR_DATABASE_UNAVAILABLE");
  const response = await fetch(dataUrl.replace(/\/$/,"")+"/rpc/"+name, { method:"POST", headers:{ Authorization:authorization, "Content-Type":"application/json", Accept:"application/json" }, body:JSON.stringify(args), cache:"no-store" });
  const payload = await response.json().catch(()=>null);
  if (!response.ok) throw new Error(payload?.message || payload?.hint || payload?.details || "Accès refusé ou opération impossible.");
  return payload;
}
export { TEMP_PASSWORD, passwordHash, activationToken, baseUrl, sendAccessEmail, callRpc };
