import { createHash, createHmac } from "node:crypto";
import { applyOriginHeaders } from "../origin-policy.js";
const hash=(value)=>createHash("sha256").update(value).digest("hex");
async function rpc(name,args){
 const url=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");
 const key=process.env.SUPABASE_ANON_KEY;
 if(!url||!key)throw new Error("SUPABASE_UNAVAILABLE");
 const response=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(args),cache:"no-store"});
 if(!response.ok)throw new Error("SUPABASE_RPC_FAILED");
 return response.json();
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");
 if(!applyOriginHeaders(req,res))return res.status(403).json({ok:false,error:"Origine non autorisée pour ce service."});
 if(req.method==="OPTIONS")return req.headers.origin?res.status(204).end():res.status(403).end();
 if(req.method!=="POST")return res.status(405).json({ok:false,error:"Méthode non autorisée."});
 if(!req.headers.origin)return res.status(403).json({ok:false,error:"Origine non autorisée pour ce service."});
 if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({ok:false,error:"Format de requête non pris en charge."});
 const numero=String(req.body?.numero||"").trim().toUpperCase();let telephone=String(req.body?.telephone||"").replace(/\D/g,"");
 if(telephone.length===10&&telephone.startsWith("0"))telephone="225"+telephone;
 if(!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(numero)||telephone.length<8||telephone.length>15)return res.status(400).json({ok:false,error:"Renseignez un identifiant membre et un numéro de téléphone valides."});
 try{
  const forwarded=req.headers["x-forwarded-for"];const ip=String(Array.isArray(forwarded)?forwarded[0]:forwarded||req.socket?.remoteAddress||"unknown").split(",")[0].trim();
  const allowed=await rpc("consommer_limites_auth",{_ip_hash:hash("garrot-member-ip:"+ip),_account_ip_hash:hash("garrot-member-pair:"+ip+":"+numero),_account_hash:hash("garrot-member-reference:"+numero)});
  if(allowed!==true){res.setHeader("Retry-After","900");return res.status(429).json({ok:false,error:"Trop de tentatives. Réessayez dans quelques minutes."});}
  const email=await rpc("verifier_acces_membre",{_numero:numero,_telephone:telephone});
  if(typeof email!=="string"||!email.includes("@"))return res.status(401).json({ok:false,error:"Identifiant membre ou numéro de téléphone incorrect."});
  const secret=process.env.GARROT_MEMBER_AUTH_SECRET;if(!secret)throw new Error("MEMBER_AUTH_SECRET_MISSING");
  const password=createHmac("sha256",secret).update("garrot-member-account:"+numero).digest("base64url")+"G9!";
  return res.status(200).json({ok:true,email,password});
 }catch(error){console.error("Member access verification failed",error instanceof Error?error.message:"unknown");return res.status(503).json({ok:false,error:"La vérification est momentanément indisponible. Réessayez."});}
}