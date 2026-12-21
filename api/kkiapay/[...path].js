import { createClient } from "@supabase/supabase-js";
import { kkiapay } from "@kkiapay-org/nodejs-sdk";
import { applyOriginHeaders } from "../../server/origin-policy.js";
export const config={maxDuration:30};
const clean=value=>String(value||"").trim();
function keys(){return{publicKey:clean(process.env.KKIAPAY_PUBLIC_KEY),privateKey:clean(process.env.KKIAPAY_PRIVATE_KEY),secretKey:clean(process.env.KKIAPAY_SECRET),sandbox:String(process.env.KKIAPAY_SANDBOX||"").toLowerCase()==="true"};}
function reply(res,status,payload){res.setHeader("Cache-Control","no-store, max-age=0");res.setHeader("X-Content-Type-Options","nosniff");return res.status(status).json(payload);}
export default async function handler(req,res){
 if(!applyOriginHeaders(req,res))return reply(res,403,{error:"Origine non autorisée."});
 const path=Array.isArray(req.query?.path)?req.query.path[0]:req.query?.path;
 const configKeys=keys();
 if(path==="config"&&req.method==="GET"){
  const available=Boolean(configKeys.publicKey&&configKeys.privateKey&&configKeys.secretKey);
  return reply(res,200,{available,publicKey:available?configKeys.publicKey:undefined,sandbox:configKeys.sandbox});
 }
 if(path!=="verify")return reply(res,404,{error:"Route Kkiapay introuvable."});
 if(req.method!=="POST")return reply(res,405,{error:"Méthode non autorisée."});
 if(!configKeys.publicKey||!configKeys.privateKey||!configKeys.secretKey)return reply(res,503,{error:"Les clés serveur Kkiapay ne sont pas configurées."});
 const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(!token)return reply(res,401,{error:"Connexion requise."});
 const transactionId=clean(req.body?.transactionId);
 const adhesionId=clean(req.body?.adhesionId);
 const type=clean(req.body?.type);
 const lieA=req.body?.lieA?clean(req.body.lieA):null;
 if(!/^[A-Za-z0-9_-]{6,120}$/.test(transactionId)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(adhesionId)||!["adhesion","carence","reconstitution","remboursement_pret"].includes(type)||(lieA&&!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(lieA)))return reply(res,400,{error:"Référence de paiement invalide."});
 try{
  const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const anon=process.env.SUPABASE_ANON_KEY;
  if(!base||!anon)return reply(res,503,{error:"Connexion Supabase indisponible."});
  const supabase=createClient(base,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
  const {data:userData,error:userError}=await supabase.auth.getUser(token);
  if(userError||!userData?.user?.id)return reply(res,401,{error:"Session expirée. Reconnectez-vous."});
  const k=kkiapay({privatekey:configKeys.privateKey,publickey:configKeys.publicKey,secretkey:configKeys.secretKey,...(configKeys.sandbox?{sandbox:true}:{})});
  const transaction=await k.verify(transactionId);
  const status=String(transaction?.status||"").toUpperCase();
  const amount=Number(transaction?.amount);
  if(status!=="SUCCESS"||!Number.isFinite(amount)||amount<=0||String(transaction?.transactionId||transactionId)!==transactionId)return reply(res,402,{error:"Kkiapay n’a pas confirmé un paiement réussi."});
  const {error:recordError}=await supabase.rpc("enregistrer_paiement",{_user_id:userData.user.id,_adhesion_id:adhesionId,_type:type,_montant:amount,_transaction_id:transactionId,_lie_a:lieA});
  if(recordError)return reply(res,409,{error:recordError.message||"Le paiement ne correspond pas au montant dû ou au dossier."});
  return reply(res,200,{ok:true,transactionId,status,amount});
 }catch(error){console.error("[LE GARROT] Kkiapay verification failed:",error instanceof Error?error.message:"unknown");return reply(res,502,{error:"La vérification serveur Kkiapay a échoué. Le paiement n’a pas été confirmé."});}
}
