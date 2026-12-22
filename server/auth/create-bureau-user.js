import { callRpc,sendBureauAccessLinkEmail,getTrustedOrigin,generateBureauActionLink } from "../bureau-access.js";
import { applyOriginHeaders } from "../origin-policy.js";
export const config={maxDuration:20};
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");
 if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée pour ce service."});
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="POST")return res.status(405).json({error:"Méthode non autorisée."});
 const username=String(req.body?.username||"").trim().toLowerCase();const email=String(req.body?.email||"").trim().toLowerCase();const roleId=String(req.body?.role_id||"");
 if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[0-9a-f-]{36}$/i.test(roleId))return res.status(400).json({error:"Renseignez un nom d’utilisateur, une adresse e-mail et un rôle valides."});
 try{
  const allowed=await callRpc(req,"verifier_creation_compte_bureau",{_username:username,_role_id:roleId});
  if(allowed!==true)return res.status(403).json({error:"Création refusée : rôle non autorisé ou nom d’utilisateur déjà utilisé."});
  const origin=getTrustedOrigin(req);
  const generated=await generateBureauActionLink({email,username,kind:"invite",origin});
  const newUser=generated.user;
  if(!newUser?.id)throw new Error("Supabase Auth n’a pas retourné l’identifiant du compte invité.");
  const account=await callRpc(req,"enregistrer_compte_bureau",{_user_id:newUser.id,_username:username,_role_id:roleId});
  const mail=await sendBureauAccessLinkEmail({to:email,username,actionLink:generated.actionLink,kind:"invite"});
  return res.status(201).json({ok:true,username:account?.username||username,email:account?.email||email,actionLink:generated.actionLink,emailSent:mail.sent,emailReason:mail.reason});
 }catch(error){console.error("[LE GARROT] Bureau account invitation:",error instanceof Error?error.message:"unknown");return res.status(400).json({error:error instanceof Error?error.message:"Création du compte impossible."});}
}