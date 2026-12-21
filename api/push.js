import {authenticateRequest,createUserClient,hasGarrotCommAccess,isAllowedPushEndpoint,sendWebPush} from "../server/push.js";
export const config={maxDuration:30};
function bodyOf(req){if(typeof req.body==="string"){try{return JSON.parse(req.body);}catch{return{};}}return req.body&&typeof req.body==="object"?req.body:{};}
const isUuid=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i.test(value);
async function subscribe(req,res,user,client){
 const body=bodyOf(req);const subscription=body.subscription||body;const endpoint=typeof subscription.endpoint==="string"?subscription.endpoint:"";
 if(!isAllowedPushEndpoint(endpoint))return res.status(400).json({error:"Abonnement push invalide."});
 if(req.method==="DELETE"){
  const {error}=await client.from("push_subscriptions").delete().eq("user_id",user.id).eq("endpoint",endpoint);
  if(error)throw error;return res.status(200).json({success:true});
 }
 const adhesionId=isUuid(body.adhesionId)?body.adhesionId:null;
 if(adhesionId){
  const {data:adhesion,error:adhesionError}=await client.from("adhesions").select("id").eq("id",adhesionId).eq("user_id",user.id).maybeSingle();
  if(adhesionError)throw adhesionError;
  if(!adhesion)return res.status(403).json({error:"Ce dossier n’est pas associé à votre compte."});
 }
 const p256dh=subscription.keys?.p256dh;const auth=subscription.keys?.auth;
 if(typeof p256dh!=="string"||typeof auth!=="string")return res.status(400).json({error:"Clés de chiffrement de l’appareil manquantes."});
 const {error}=await client.from("push_subscriptions").upsert({user_id:user.id,adhesion_id:adhesionId,endpoint,p256dh,auth,user_agent:String(req.headers["user-agent"]||"").slice(0,500),statut:"actif",updated_at:new Date().toISOString()},{onConflict:"user_id,endpoint"});
 if(error)throw error;return res.status(200).json({success:true});
}
async function sendNotification(req,res,user,client){
 const body=bodyOf(req);const kind=body.kind;if(kind!=="message"&&kind!=="call")return res.status(400).json({error:"Type de notification invalide."});
 const resourceId=kind==="message"?body.messageId:body.meetingId;if(!isUuid(resourceId))return res.status(400).json({error:"Référence de notification invalide."});
 if(!await hasGarrotCommAccess(client))return res.status(403).json({error:"Accès Garrot_Comm non autorisé."});
 let payload;let meetingId=null;
 if(kind==="message"){
  const {data:message,error}=await client.from("garrot_comm_messages").select("id,channel_id,author_id,deleted_at").eq("id",resourceId).eq("author_id",user.id).is("deleted_at",null).maybeSingle();
  if(error)throw error;if(!message)return res.status(404).json({error:"Message ou appel introuvable."});
  const {data:channel,error:channelError}=await client.from("garrot_comm_channels").select("slug").eq("id",message.channel_id).maybeSingle();
  if(channelError)throw channelError;if(channel?.slug!=="bureau-executif")return res.status(404).json({error:"Message ou appel introuvable."});
  const {data:profile}=await client.from("user_profiles").select("username").eq("user_id",user.id).maybeSingle();
  payload={kind:"message",title:"Garrot_Comm · Nouveau message",body:(profile?.username||"Membre du Bureau")+" vous a écrit dans le Bureau Exécutif.",url:"/be/garrot-comm",tag:"garrot-message-"+message.id};
 }else{
  const {data:meeting,error}=await client.from("garrot_comm_meetings").select("id,title,media_mode").eq("id",resourceId).eq("created_by",user.id).eq("status","live").maybeSingle();
  if(error)throw error;if(!meeting)return res.status(404).json({error:"Message ou appel introuvable."});meetingId=meeting.id;
  const {data:profile}=await client.from("user_profiles").select("username").eq("user_id",user.id).maybeSingle();
  payload={kind:"call",title:"Appel entrant · LE GARROT",body:(profile?.username||"Le Bureau Exécutif")+" vous appelle · "+(meeting.media_mode==="audio"?"Audio":"Vidéo"),url:"/be/garrot-comm",meetingId:meeting.id,tag:"garrot-call-"+meeting.id};
 }
 const {data:subscriptions,error}=await client.rpc("lister_abonnements_push",{_meeting_id:meetingId});
 if(error)throw error;let delivered=0,expired=0;
 await Promise.all((subscriptions||[]).map(async subscription=>{
  try{const status=await sendWebPush({...subscription,auth:subscription.auth_key},payload);
   if(status===404||status===410){expired++;await client.rpc("marquer_abonnement_push_expire",{_subscription_id:subscription.id});}
   else if(status>=200&&status<300)delivered++;
   else console.warn("[LE GARROT] Push provider status:",status);
  }catch(error){console.warn("[LE GARROT] Envoi push non abouti:",error instanceof Error?error.message:"unknown");}
 }));
 return res.status(200).json({success:true,delivered,expired});
}
export default async function handler(req,res){
 const operation=req.query?.operation;
 if(operation==="key"){if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Méthode non autorisée."});}const publicKey=process.env.VAPID_PUBLIC_KEY;if(!publicKey)return res.status(503).json({error:"Notifications push indisponibles."});res.setHeader("Cache-Control","public, max-age=3600, stale-while-revalidate=86400");return res.status(200).json({publicKey});}
 if(operation!=="subscribe"&&operation!=="send")return res.status(404).json({error:"Route push introuvable."});
 const expected=operation==="subscribe"?["POST","DELETE"]:["POST"];if(!expected.includes(req.method)){res.setHeader("Allow",expected.join(", "));return res.status(405).json({error:"Méthode non autorisée."});}
 try{const user=await authenticateRequest(req);if(!user)return res.status(401).json({error:"Session expirée. Reconnectez-vous."});const client=createUserClient(user.token);if(operation==="subscribe")return await subscribe(req,res,user,client);return await sendNotification(req,res,user,client);}
 catch(error){console.error("[LE GARROT] Opération push impossible:",error instanceof Error?error.message:"unknown");return res.status(500).json({error:"Le service de notifications n’a pas pu traiter la demande."});}
}
