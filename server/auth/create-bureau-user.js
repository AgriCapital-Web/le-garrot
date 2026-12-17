import { TEMP_PASSWORD, passwordHash, activationToken, baseUrl, sendAccessEmail, callRpc } from "../bureau-access.js";
import { applyOriginHeaders } from "../origin-policy.js";

export const config = { maxDuration: 20 };
export default async function handler(req, res) {
  res.setHeader("Cache-Control","no-store, max-age=0");
  if (!applyOriginHeaders(req,res)) return res.status(403).json({error:"Origine non autorisée pour ce service."});
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error:"Méthode non autorisée." });
  const username=String(req.body?.username||"").trim().toLowerCase();
  const email=String(req.body?.email||"").trim().toLowerCase();
  const roleId=String(req.body?.role_id||"");
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[0-9a-f-]{36}$/i.test(roleId)) return res.status(400).json({error:"Renseignez un nom d’utilisateur, une adresse e-mail et un rôle valides."});
  try {
    const activation=activationToken();
    await callRpc(req,"creer_compte_bureau",{_username:username,_email:email,_password_hash:passwordHash(TEMP_PASSWORD),_role_id:roleId,_activation_token_hash:activation.hash});
    const activationUrl=baseUrl(req)+"/be/activation?username="+encodeURIComponent(username)+"&token="+encodeURIComponent(activation.token);
    const mail=await sendAccessEmail({to:email,username,activationUrl});
    return res.status(201).json({ok:true,emailSent:mail.sent,activationUrl:mail.sent?undefined:activationUrl});
  } catch(error) {
    console.error("[LE GARROT] Bureau account creation:",error instanceof Error?error.message:"unknown");
    return res.status(400).json({error:error instanceof Error?error.message:"Création du compte impossible."});
  }
}
