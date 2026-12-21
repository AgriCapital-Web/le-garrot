import { renderFiche } from "../server/fiche/renderFiche.js";
import { applyOriginHeaders } from "../server/origin-policy.js";
export const config={maxDuration:30};
export default async function handler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");res.setHeader("X-Content-Type-Options","nosniff");
 if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée."});
 if(req.method==="OPTIONS")return res.status(204).end();if(req.method!=="GET")return res.status(405).json({error:"Méthode non autorisée."});
 const authorization=String(req.headers.authorization||"");if(!authorization.startsWith("Bearer "))return res.status(401).json({error:"Connexion requise."});
 const id=String(req.query?.id||"");if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.status(400).json({error:"Identifiant d’adhésion invalide."});
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;if(!base||!key)return res.status(503).json({error:"Service de génération PDF non configuré."});
 const headers={apikey:key,Authorization:authorization,Accept:"application/json"};
 async function getRows(table,params){const q=new URLSearchParams(params);const response=await fetch(base+"/rest/v1/"+table+"?"+q.toString(),{headers,cache:"no-store"});if(!response.ok)throw new Error("Lecture Supabase impossible pour "+table);return response.json();}
 async function rpc(name,args){const response=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(args),cache:"no-store"});if(!response.ok)throw new Error("Vérification des permissions impossible.");return response.json();}
 try{
  const permissions=await rpc("mes_permissions",{});if(!Array.isArray(permissions)||!permissions.some(p=>["adhesions.view","adhesions.validate"].includes(String(p))))return res.status(403).json({error:"Vous ne disposez pas des droits nécessaires pour consulter cette fiche."});
  const adhesionRows=await getRows("adhesions",{select:"validation_statut,valide_le,validated_at,archive_at",id:"eq."+id,limit:"1"});const adhesion=adhesionRows?.[0];
  if(!adhesion||adhesion.archive_at||adhesion.validation_statut!=="valide"||!(adhesion.validated_at||adhesion.valide_le))return res.status(409).json({error:"La fiche PDF est disponible uniquement après validation de l’adhésion."});
  const sql=async(strings,...values)=>{
   const statement=strings.join(" ").replace(/\s+/g," ").trim().toLowerCase();const adhesionId=String(values[0]||"");
   if(statement.startsWith("select * from public.adhesions"))return getRows("adhesions",{select:"*",id:"eq."+adhesionId,archive_at:"is.null",limit:"1"});
   if(statement.includes("from public.membres"))return getRows("membres",{select:"nom,prenoms,type_piece,numero_piece",adhesion_id:"eq."+adhesionId,lien:"neq.Tuteur",statut:"not.in.(remplace,retire)",retire_at:"is.null",order:"inscrit_le.asc,created_at.asc,id.asc"});
   if(statement.includes("document_type = 'photo_tuteur'"))return getRows("adhesion_documents",{select:"object_key",adhesion_id:"eq."+adhesionId,document_type:"eq.photo_tuteur",order:"created_at.desc",limit:"1"});
   if(statement.includes("document_type = 'signature_demandeur'"))return getRows("adhesion_documents",{select:"object_key",adhesion_id:"eq."+adhesionId,document_type:"eq.signature_demandeur",order:"created_at.desc",limit:"1"});
   throw new Error("Requête PDF non prise en charge.");
  };
  const {pdf,reference}=await renderFiche(id,sql,authorization);
  res.setHeader("Content-Type","application/pdf");res.setHeader("Content-Disposition","inline; filename=\"Fiche-adhesion-"+reference+".pdf\"");res.setHeader("Content-Length",String(pdf.byteLength));
  return res.status(200).send(Buffer.from(pdf));
 }catch(error){console.error("[LE GARROT] PDF adhesion error:",error instanceof Error?error.message:"unknown");return res.status(500).json({error:"La fiche d’adhésion n’a pas pu être générée. Réessayez."});}
}
