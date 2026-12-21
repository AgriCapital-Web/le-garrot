import { createHash } from "node:crypto";
import { applyOriginHeaders } from "../origin-policy.js";
const hash=(value)=>createHash("sha256").update(value).digest("hex");
async function rpc(name,args){
 const url=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;
 if(!url||!key)throw new Error("SUPABASE_UNAVAILABLE");
 const response=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(args),cache:"no-store"});
 if(!response.ok)throw new Error("SUPABASE_RPC_FAILED");return response.json();
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");
 if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée pour ce service."});
 if(req.method==="OPTIONS")return req.headers.origin?res.status(204).end():res.status(403).end();
 if(req.method!=="POST")return res.status(405).json({error:"Méthode non autorisée."});
 if(!req.headers.origin)return res.status(403).json({error:"Origine non autorisée pour ce service."});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"Format de requête non pris en charge."});
 const identifier=String(req.body?.identifier||"").trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(identifier))return res.status(400).json({error:"Nom d’utilisateur invalide."});
 try{
  const forwarded=req.headers["x-forwarded-for"];const ip=String(Array.isArray(forwarded)?forwarded[0]:forwarded||req.socket?.remoteAddress||"unknown").split(",")[0].trim();
  const allowed=await rpc("consommer_limites_auth",{_ip_hash:hash("garrot-admin-ip:"+ip),_account_ip_hash:hash("garrot-admin-account-ip:"+ip+":"+identifier),_account_hash:hash("garrot-admin-account:"+identifier)});
  if(allowed!==true){res.setHeader("Retry-After","900");return res.status(429).json({error:"Trop de tentatives. Réessayez dans quelques minutes."});}
  const email=await rpc("resoudre_email_bureau",{_username:identifier});
  if(typeof email!=="string"||!email.includes("@"))return res.status(401).json({error:"Identifiant ou mot de passe incorrect."});
  return res.status(200).json({email:email.toLowerCase()});
 }catch(error){console.error("Username resolution failed",error instanceof Error?error.message:"unknown");return res.status(503).json({error:"La vérification du compte est temporairement indisponible."});}
}