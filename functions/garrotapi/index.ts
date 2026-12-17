import { createHash, createHmac } from "node:crypto";

const origins = new Set(["https://legarrot.ci", "https://www.legarrot.ci", "https://legarrot.agricapital.ci", "https://legarrot.vercel.app"]);
const attempts = new Map<string, { start: number; count: number }>();
const cors = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": origins.has(origin) ? origin : "https://legarrot.ci", "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Vary": "Origin" };
};
const reply = (request: Request, data: unknown, status = 200) => Response.json(data, { status, headers: cors(request) });
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const hmac = (key: string | Buffer, value: string) => createHmac("sha256", key).update(value).digest();
const enc = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

function presign(bucket: string, key: string, method: "GET" | "PUT", expires = 300) {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const access = process.env.AWS_ACCESS_KEY_ID;
  const secret = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION ?? "us-east-2";
  if (!endpoint || !access || !secret) throw new Error("STORAGE_UNAVAILABLE");
  const host = new URL(endpoint).host;
  const uri = "/" + bucket + "/" + key.split("/").map(enc).join("/");
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const scope = date + "/" + region + "/s3/aws4_request";
  const params = [["X-Amz-Algorithm","AWS4-HMAC-SHA256"],["X-Amz-Credential",access+"/"+scope],["X-Amz-Date",amzDate],["X-Amz-Expires",String(expires)],["X-Amz-SignedHeaders","host"]].sort(([a],[b])=>a.localeCompare(b));
  const query = params.map(([k,v])=>enc(k)+"="+enc(v)).join("&");
  const canonical = method+"\n"+uri+"\n"+query+"\nhost:"+host+"\n\nhost\nUNSIGNED-PAYLOAD";
  const stringToSign = "AWS4-HMAC-SHA256\n"+amzDate+"\n"+scope+"\n"+hash(canonical);
  const signing = hmac(hmac(hmac(hmac("AWS4"+secret,date),region),"s3"),"aws4_request");
  const signature = createHmac("sha256", signing).update(stringToSign).digest("hex");
  return endpoint.replace(/\/$/,"")+uri+"?"+query+"&X-Amz-Signature="+signature;
}
async function canAccess(request: Request, adhesionId: string) {
  const authorization = request.headers.get("authorization");
  const dataUrl = process.env.NEON_DATA_API_URL;
  if (!authorization || !dataUrl) return false;
  const response = await fetch(dataUrl+"/adhesions?id=eq."+encodeURIComponent(adhesionId)+"&select=id", { headers: { Authorization: authorization, Accept: "application/json" } });
  if (!response.ok) return false;
  const rows = await response.json() as unknown[];
  return rows.length > 0;
}
const handler = {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors(request)});
    if (request.method === "GET" && path === "/health") return reply(request,{ok:true,storage:Boolean(process.env.AWS_ENDPOINT_URL_S3&&process.env.AWS_ACCESS_KEY_ID&&process.env.AWS_SECRET_ACCESS_KEY),payments:false});
    if (request.method === "GET" && path === "/kkiapay/config") return reply(request,{publicKey:process.env.KKIAPAY_PUBLIC_KEY??"",sandbox:process.env.KKIAPAY_SANDBOX==="true",available:false});
    if (request.method === "POST" && path === "/storage/presign-public") {
      if (!origins.has(request.headers.get("origin")??"")) return reply(request,{error:"Origine non autorisée."},403);
      const ip=(request.headers.get("x-forwarded-for")??"unknown").split(",")[0].trim();
      const current=attempts.get(ip)??{start:Date.now(),count:0};
      if (Date.now()-current.start>3600000){current.start=Date.now();current.count=0;}
      current.count++;attempts.set(ip,current);
      if(current.count>100)return reply(request,{error:"Trop de téléversements. Réessayez plus tard."},429);
      const body=await request.json() as {adhesionId?:string;fileName?:string;contentType?:string};
      if(!body.adhesionId||!/^[0-9a-f-]{36}$/i.test(body.adhesionId)||!["application/pdf","image/jpeg","image/png","image/webp"].includes(body.contentType??""))return reply(request,{error:"Fichier invalide."},400);
      const key=body.adhesionId+"/"+crypto.randomUUID()+"-"+(body.fileName??"document").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
      try{return reply(request,{url:presign("pieces-adhesion",key,"PUT"),key,method:"PUT",headers:{"Content-Type":body.contentType}});}
      catch{return reply(request,{error:"Stockage indisponible."},503);}
    }
    if (request.method === "POST" && path === "/storage/presign") {
      const body=await request.json() as {adhesionId?:string;fileName?:string;contentType?:string;operation?:"upload"|"download";key?:string;bucket?:"pieces-deces"|"pieces-adhesion"};
      if(!body.adhesionId||!/^[0-9a-f-]{36}$/i.test(body.adhesionId)||!await canAccess(request,body.adhesionId))return reply(request,{error:"Accès refusé."},403);
      if(!["pieces-deces","pieces-adhesion"].includes(body.bucket??""))return reply(request,{error:"Espace invalide."},400);
      const operation=body.operation??"upload";
      const key=operation==="upload"?body.adhesionId+"/"+crypto.randomUUID()+"-"+(body.fileName??"document").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100):body.key;
      if(!key||!key.startsWith(body.adhesionId+"/"))return reply(request,{error:"Document invalide."},400);
      try{return reply(request,{url:presign(body.bucket!,key,operation==="upload"?"PUT":"GET"),key,method:operation==="upload"?"PUT":"GET",headers:operation==="upload"?{"Content-Type":body.contentType??"application/octet-stream"}:{},expiresIn:300});}
      catch{return reply(request,{error:"Stockage indisponible."},503);}
    }
    if(request.method==="POST"&&path==="/storage/presign-member-photo") {
      const authorization=request.headers.get("authorization");
      const body=await request.json() as {memberId?:string};
      if(!authorization||!body.memberId||!/^[0-9a-f-]{36}$/i.test(body.memberId))return reply(request,{error:"Membre introuvable."},404);
      const dataUrl=process.env.NEON_DATA_API_URL;
      if(!dataUrl)return reply(request,{error:"Vérification indisponible."},503);
      const checked=await fetch(dataUrl+"/rpc/verifier_membre_public",{method:"POST",headers:{Authorization:authorization,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({_membre_id:body.memberId})});
      if(!checked.ok)return reply(request,{error:"Membre introuvable."},404);
      const member=await checked.json() as {photo_key?:string}|null;
      if(!member?.photo_key)return reply(request,{error:"Photo indisponible."},404);
      try{return reply(request,{url:presign("pieces-adhesion",member.photo_key,"GET",180)});}
      catch{return reply(request,{error:"Photo indisponible."},503);}
    }
    if(request.method==="POST"&&path==="/storage/presign-death-photo") {
      const authorization=request.headers.get("authorization");
      const body=await request.json() as {dossierId?:string};
      if(!authorization||!body.dossierId||!/^[0-9a-f-]{36}$/i.test(body.dossierId))return reply(request,{error:"Annonce introuvable."},404);
      const dataUrl=process.env.NEON_DATA_API_URL;
      if(!dataUrl)return reply(request,{error:"Service photo indisponible."},503);
      try {
        const checked=await fetch(dataUrl.replace(/\/$/,"")+"/rpc/photo_deces_publique",{
          method:"POST",
          headers:{Authorization,"Content-Type":"application/json",Accept:"application/json"},
          body:JSON.stringify({_dossier_id:body.dossierId}),
        });
        if(!checked.ok)return reply(request,{error:"Photo indisponible."},404);
        const key=await checked.json() as string|null;
        if(!key)return reply(request,{error:"Photo indisponible."},404);
        return reply(request,{url:presign("pieces-deces",key,"GET",180)});
      } catch {
        return reply(request,{error:"Photo indisponible."},503);
      }
    }
    if((request.method==="POST"||request.method==="GET")&&path==="/cron/carence-notifications") {
      const authUrl=process.env.NEON_AUTH_URL;
      const dataUrl=process.env.NEON_DATA_API_URL;
      if(!authUrl||!dataUrl)return reply(request,{error:"Service de notification indisponible."},503);
      try {
        const tokenResponse=await fetch(authUrl.replace(/\/$/,"")+"/token/anonymous",{headers:{Accept:"application/json"}});
        if(!tokenResponse.ok)return reply(request,{error:"Jeton de service indisponible."},503);
        const tokenData=await tokenResponse.json() as {token?:string};
        if(!tokenData.token)return reply(request,{error:"Jeton de service invalide."},503);
        const result=await fetch(dataUrl.replace(/\/$/,"")+"/rpc/preparer_notifications_carence",{
          method:"POST",
          headers:{Authorization:"Bearer "+tokenData.token,"Content-Type":"application/json",Accept:"application/json"},
          body:"{}",
        });
        if(!result.ok)return reply(request,{error:"La préparation des notifications a échoué."},503);
        const count=await result.json();
        return reply(request,{ok:true,notificationsCreated:count});
      } catch {
        return reply(request,{error:"La préparation des notifications a échoué."},503);
      }
    }
    if(request.method==="POST"&&path==="/kkiapay/verify")return reply(request,{error:"Le service de paiement n'est pas encore configuré."},503);
    return reply(request,{error:"Route introuvable."},404);
  },
};
export default handler;
