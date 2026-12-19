function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}

async function callRpc(req, name, args) {
  const dataUrl = process.env.NEON_DATA_API_URL || process.env.VITE_NEON_DATA_API_URL;
  const authorization = req.headers.authorization;
  if (!dataUrl || !authorization) throw new Error("AUTH_OR_DATABASE_UNAVAILABLE");
  const response = await fetch(dataUrl.replace(/\/$/, "") + "/rpc/" + name, {
    method: "POST",
    headers: { Authorization: authorization, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || payload?.hint || payload?.details || "Accès refusé ou opération impossible.");
  return payload;
}

async function sendTemporaryAccessEmail({ to, username, password }) {
  const from = process.env.LE_GARROT_MAIL_FROM;
  if (!from) return { sent: false, reason: "LE_GARROT_MAIL_FROM_MISSING" };
  const safeUsername = escapeHtml(username);
  const safePassword = escapeHtml(password);
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172b4d"><h2 style="color:#10275a">Accès au Bureau Exécutif — LE GARROT</h2><p>Votre compte du Bureau Exécutif a été créé.</p><p><b>Nom d’utilisateur :</b> ${safeUsername}</p><p><b>Mot de passe temporaire :</b> ${safePassword}</p><p>Ce mot de passe expire dans dix minutes et doit être remplacé dès la première connexion. Complétez ensuite votre profil pour activer votre accès.</p><p>LE GARROT — Bureau Exécutif</p></div>`;
  const text = `Votre compte LE GARROT est prêt.\nNom d’utilisateur : ${username}\nMot de passe temporaire : ${password}\nCe mot de passe expire dans dix minutes et doit être remplacé dès la première connexion.`;
  if (process.env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: "Vos accès au Bureau Exécutif — LE GARROT", html, text }),
    });
    if (response.ok) return { sent: true };
    return { sent: false, reason: "RESEND_" + response.status };
  }
  if (process.env.BREVO_API_KEY) {
    const match = from.match(/^(.*?)<([^>]+)>$/);
    const sender = match ? { name: match[1].trim().replace(/["']/g, ""), email: match[2].trim() } : { name: "LE GARROT", email: from.trim() };
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender, to: [{ email: to }], subject: "Vos accès au Bureau Exécutif — LE GARROT", htmlContent: html, textContent: text }),
    });
    if (response.ok) return { sent: true };
    return { sent: false, reason: "BREVO_" + response.status };
  }
  return { sent: false, reason: "MAIL_PROVIDER_NOT_CONFIGURED" };
}

export { callRpc, sendTemporaryAccessEmail };
