/**
 * Charge une image locale/base64 ou un document privé depuis Supabase Storage.
 */
export async function loadImage(v:unknown,authorization?:string):Promise<Uint8Array|null>{
 try{
  if(!v)return null;if(v instanceof Uint8Array)return v;if(typeof v!=="string")return null;
  const s=v.trim();const privateKey=s.startsWith("private:")?s.slice(8):"";
  if(privateKey){
   const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;
   if(!base||!key||!authorization||privateKey.includes(".."))return null;
   const path=privateKey.split("/").map(encodeURIComponent).join("/");
   const response=await fetch(base+"/storage/v1/object/authenticated/documents-prives/"+path,{headers:{apikey:key,Authorization:authorization},cache:"no-store"});
   return response.ok?new Uint8Array(await response.arrayBuffer()):null;
  }
  if(/^https?:\/\//i.test(s)){const response=await fetch(s);return response.ok?new Uint8Array(await response.arrayBuffer()):null;}
  if(/^\\\\x[0-9a-f]+$/i.test(s)){const hex=s.slice(2);const out=new Uint8Array(hex.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(hex.substr(i*2,2),16);return out;}
  const binary=atob(s.replace(/^data:[^;]+;base64,/,"").replace(/\s/g,""));const out=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);return out;
 }catch(error){console.warn("[fiche] image illisible",error);return null;}
}
