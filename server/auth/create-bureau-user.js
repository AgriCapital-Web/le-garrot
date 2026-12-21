import { randomBytes } from "node:crypto";
import { callRpc,sendTemporaryAccessEmail } from "../bureau-access.js";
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
  const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!base||!key)throw new Error("Configuration administrative Auth indisponible : SUPABASE_SERVICE_ROLE_KEY manquante.");
  const temporaryPassword=randomBytes(18).toString("base64url")+"A9!";
  const signup=await fetch(base+"/auth/v1/admin/users",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({email,password:temporaryPassword,email_confirm:true,user_metadata:{username,account_type:"bureau"}}),cache:"no-store"});
  const payload=await signup.json().catch(()=>null);const newUser=payload?.user||payload;
  if(!signup.ok||!newUser?.id)throw new Error(payload?.msg||payload?.message||"La création du compte Supabase Auth a échoué.");
  const account=await callRpc(req,"enregistrer_compte_bureau",{_user_id:newUser.id,_username:username,_role_id:roleId});
  const mail=await sendTemporaryAccessEmail({to:email,username,password:temporaryPassword});
  return res.status(201).json({ok:true,username:account?.username||username,email:account?.email||email,temporaryPassword,emailSent:mail.sent});
 }catch(error){console.error("[LE GARROT] Bureau account creation:",error instanceof Error?error.message:"unknown");return res.status(400).json({error:error instanceof Error?error.message:"Création du compte impossible."});}
}