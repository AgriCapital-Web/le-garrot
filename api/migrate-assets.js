export const config={maxDuration:300};
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="GET")return res.status(405).json({error:"Méthode non autorisée."});
 if(String(req.query?.run||"")!=="1")return res.status(400).json({error:"Paramètre d’exécution manquant."});
 const token=process.env.GARROT_ASSET_MIGRATION_TOKEN;
 if(!token)return res.status(410).json({error:"Migration des médias déjà désactivée."});
 try{
  const response=await fetch("https://kydlpwodbskftqtfjdld.supabase.co/functions/v1/migrate-public-assets?key="+encodeURIComponent(token),{method:"GET",cache:"no-store"});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)return res.status(response.status).json({error:"La migration des médias Supabase a échoué.",details:payload});
  return res.status(200).json(payload);
 }catch(error){console.error("Public media migration failed",error instanceof Error?error.message:"unknown");return res.status(502).json({error:"Le service Supabase de migration des médias est indisponible."});}
}
