import { randomBytes } from "node:crypto";
import { callRpc,createSupabaseBureauUser,getTrustedOrigin } from "../bureau-access.js";
import { applyOriginHeaders } from "../origin-policy.js";
export const config={maxDuration:20};
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
function generateTemporaryPassword(){return Array.from(randomBytes(8),byte=>PASSWORD_ALPHABET[byte%PASSWORD_ALPHABET.length]).join("");}
export function normalizeBureauUsername(value){
 return String(value??"").normalize("NFKD").replace(/\p{M}/gu,"").trim().toLowerCase().replace(/\s+/g,".");
}
export function validateBureauAccountInput({username,email,roleId,firstName,lastName}){
 if(firstName.length<2||firstName.length>80)return "Prénom invalide : renseignez entre 2 et 80 caractères.";
 if(lastName.length<2||lastName.length>80)return "Nom invalide : renseignez entre 2 et 80 caractères.";
 if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username))return "Nom d’utilisateur invalide : utilisez 3 à 40 caractères (lettres sans accents, chiffres, point, tiret ou tiret bas). Les espaces sont convertis en points.";
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))return "Adresse e-mail invalide : vérifiez le format, par exemple nom@domaine.ci.";
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roleId))return "Rôle invalide : sélectionnez un rôle dans la liste.";
 return "";
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");
 if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée pour ce service."});
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="POST")return res.status(405).json({error:"Méthode non autorisée."});
 const username=normalizeBureauUsername(req.body?.username);
 const email=String(req.body?.email||"").trim().toLowerCase();
 const firstName=String(req.body?.first_name||"").trim().replace(/\s+/g," ");
 const lastName=String(req.body?.last_name||"").trim().replace(/\s+/g," ");
 const roleId=String(req.body?.role_id||"").trim();
 const validationError=validateBureauAccountInput({username,email,roleId,firstName,lastName});
 if(validationError)return res.status(400).json({error:validationError});
 try{
  const allowed=await callRpc(req,"verifier_creation_compte_bureau",{_username:username,_role_id:roleId});
  if(allowed!==true)return res.status(409).json({error:"Création impossible : ce nom d’utilisateur est déjà utilisé, le rôle est indisponible ou votre autorisation a expiré. Vérifiez le nom et le rôle puis actualisez la page."});
  const origin=getTrustedOrigin(req);
  const temporaryPassword=generateTemporaryPassword();
  const created=await createSupabaseBureauUser({email,password:temporaryPassword,username,firstName,lastName,origin});
  const account=await callRpc(req,"enregistrer_compte_bureau",{_user_id:created.user.id,_username:username,_role_id:roleId,_first_name:firstName,_last_name:lastName});
  return res.status(201).json({ok:true,username:account?.username||username,email:account?.email||email,firstName,lastName,temporaryPassword,emailSent:created.emailSent});
 }catch(error){console.error("[LE GARROT] Bureau account creation:",error instanceof Error?error.message:"unknown");return res.status(400).json({error:error instanceof Error?error.message:"Création du compte impossible."});}
}