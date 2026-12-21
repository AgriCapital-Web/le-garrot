export const config={maxDuration:10};
export default async function handler(req,res){
 res.setHeader("Cache-Control","public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
 const slug=typeof req.query?.slug==="string"?req.query.slug:"";
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;
 if(!slug||!base||!key)return res.status(404).end();
 try{
  const query=new URLSearchParams({slug:"eq."+slug,statut:"eq.publie",select:"image_couverture",limit:"1"});
  const response=await fetch(base+"/rest/v1/actualites?"+query.toString(),{headers:{apikey:key,Authorization:"Bearer "+key,Accept:"application/json"},cache:"no-store"});
  if(!response.ok)return res.status(404).end();
  const rows=await response.json();const value=String(rows?.[0]?.image_couverture||"");
  const match=value.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if(match){const bytes=Buffer.from(match[2],"base64");res.setHeader("Content-Type",match[1]);res.setHeader("Content-Length",String(bytes.length));return res.status(200).send(bytes);}
  if(/^https:\/\//i.test(value))return res.redirect(302,value);
  if(value.startsWith("articles/"))return res.redirect(302,base+"/storage/v1/object/public/actualites/"+value.split("/").map(encodeURIComponent).join("/"));
  return res.status(404).end();
 }catch(error){console.error("Unable to render Supabase article image",error instanceof Error?error.message:"unknown");return res.status(500).end();}
}
