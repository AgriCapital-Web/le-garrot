import { randomUUID } from "node:crypto";
import { isAllowedOrigin } from "../server/origin-policy.js";
export const config={api:{bodyParser:false},maxDuration:30};
const allowedTypes=new Set(["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm"]);
const maxBytes=4.2*1024*1024;
async function readBody(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>maxBytes)throw new Error("FILE_TOO_LARGE");chunks.push(chunk);}return Buffer.concat(chunks);}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="POST")return res.status(405).json({error:"Méthode non autorisée."});
 if(!isAllowedOrigin(String(req.headers.origin||""),req))return res.status(403).json({error:"Origine non autorisée."});
 const authorization=String(req.headers.authorization||"");const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;
 if(!authorization||!base||!key)return res.status(503).json({error:"Service de médias indisponible."});
 try{
  const permissionResponse=await fetch(base+"/rest/v1/rpc/mes_permissions",{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json",Accept:"application/json"},body:"{}",cache:"no-store"});
  if(!permissionResponse.ok)return res.status(403).json({error:"Accès réservé au Bureau Exécutif autorisé."});
  const permissions=await permissionResponse.json();if(!Array.isArray(permissions)||!permissions.includes("communication.manage"))return res.status(403).json({error:"Accès réservé au Bureau Exécutif autorisé."});
  const contentType=String(req.headers["content-type"]||"").toLowerCase().split(";")[0].trim();
  if(!allowedTypes.has(contentType))return res.status(415).json({error:"Format non accepté. Utilisez JPG, PNG, WebP, GIF, MP4 ou WebM."});
  const body=await readBody(req);if(!body.length)return res.status(400).json({error:"Le fichier est vide."});
  let fileName=String(req.headers["x-file-name"]||"media");try{fileName=decodeURIComponent(fileName);}catch{}
  const safeName=fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,90)||"media";
  const pathname="articles/"+randomUUID()+"-"+safeName;
  const uploaded=await fetch(base+"/storage/v1/object/actualites/"+pathname.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":contentType,"x-upsert":"true"},body,cache:"no-store"});
  const result=await uploaded.json().catch(()=>({}));
  if(!uploaded.ok){console.error("[LE GARROT] Supabase article media upload failed:",uploaded.status,result?.message||"");return res.status(502).json({error:"Le stockage Supabase a refusé le téléversement du média."});}
  const url=base+"/storage/v1/object/public/actualites/"+pathname.split("/").map(encodeURIComponent).join("/");
  return res.status(201).json({url,pathname,contentType});
 }catch(error){if(error instanceof Error&&error.message==="FILE_TOO_LARGE")return res.status(413).json({error:"Le fichier dépasse 4,2 Mo. Réduisez sa taille avant de recommencer."});console.error("[LE GARROT] Article media upload failed:",error instanceof Error?error.message:"unknown");return res.status(500).json({error:"Le téléversement du média a échoué."});}
}
