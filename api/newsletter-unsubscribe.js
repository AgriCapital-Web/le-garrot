export default async function handler(req,res){
 const token=typeof req.query?.token==="string"?req.query.token:"";
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;
 if(!/^[a-f0-9]{64}$/i.test(token)||!base||!key)return res.status(400).send("Lien de désinscription invalide.");
 try{
  const response=await fetch(base+"/rest/v1/rpc/desinscrire_newsletter",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({_token:token}),cache:"no-store"});
  const result=response.ok?await response.json().catch(()=>false):false;
  if(result!==true)return res.status(404).send("Ce lien a déjà été utilisé ou n’est plus valide.");
  res.setHeader("Content-Type","text/html; charset=utf-8");res.setHeader("Cache-Control","no-store, max-age=0");
  return res.status(200).send("<!doctype html><html lang='fr'><meta charset='utf-8'><meta name='viewport' content='width=device-width'><title>Désinscription — LE GARROT</title><body style='font:16px Arial,sans-serif;max-width:600px;margin:12vh auto;padding:24px;color:#10275a'><h1>Désinscription confirmée</h1><p>Votre adresse a été retirée de la lettre d’information de LE GARROT.</p><a href='/actualites'>Retour aux actualités</a></body></html>");
 }catch(error){console.error("Newsletter unsubscribe failed",error instanceof Error?error.message:"unknown");return res.status(500).send("La désinscription n’a pas pu être effectuée.");}
}
