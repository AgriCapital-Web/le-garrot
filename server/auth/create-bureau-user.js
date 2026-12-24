import { randomBytes } from "node:crypto";
import { callRpc,createSupabaseBureauUser,getTrustedOrigin } from "../bureau-access.js";
import { applyOriginHeaders } from "../origin-policy.js";
export const config={maxDuration:20};
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
function generateTemporaryPassword(){return Array.from(randomBytes(8),byte=>PASSWORD_ALPHABET[byte%PASSWORD_ALPHABET.length]).join("");}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");
 if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée pour ce service."});
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="POST")return res.status(405).json({error:"Méthode non autorisée."});
 const username=String(req.body?.username||"").trim().toLowerCase();
 const email=String(req.body?.email||"").trim().toLowerCase();
 const firstName=String(req.body?.first_name||"").trim();
 const lastName=String(req.body?.last_name||"").trim();
 const roleId=String(req.body?.role_id||"");
 if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[0-9a-f-]{36}$/i.test(roleId)||firstName.length<2||firstName.length>80||lastName.length<2||lastName.length>80)return res.status(400).json({error:"Renseignez le prénom, le nom, un nom d’utilisateur, une adresse e-mail et un rôle valides."});
 try{
  const allowed=await callRpc(req,"verifier_creation_compte_bureau",{_username:username,_role_id:roleId});
  if(allowed!==true)return res.status(403).json({error:"Création refusée : rôle non autorisé ou nom d’utilisateur déjà utilisé."});
  const origin=getTrustedOrigin(req);
  const temporaryPassword=generateTemporaryPassword();
  const created=await createSupabaseBureauUser({email,password:temporaryPassword,username,firstName,lastName,origin});
  const account=await callRpc(req,"enregistrer_compte_bureau",{_user_id:created.user.id,_username:username,_role_id:roleId,_first_name:firstName,_last_name:lastName});
  return res.status(201).json({ok:true,username:account?.username||username,email:account?.email||email,firstName,lastName,temporaryPassword,emailSent:created.emailSent});
 }catch(error){console.error("[LE GARROT] Bureau account creation:",error instanceof Error?error.message:"unknown");return res.status(400).json({error:error instanceof Error?error.message:"Création du compte impossible."});}
}