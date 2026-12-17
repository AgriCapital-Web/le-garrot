import { TEMP_PASSWORD, passwordHash, activationToken, baseUrl, sendAccessEmail, callRpc } from "../bureau-access.js";
import { applyOriginHeaders } from "../origin-policy.js";

export const config = { maxDuration: 20 };
export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store, max-age=0");
  if(req.method!=="POST")return res.status(405).json({error:"Méthode non autorisée."});
  if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée pour ce service."});
  if(req.method==="OPTIONS")return res.status(204).end();
  const userId=String(req.body?.user_id||"");
  if(!/^[0-9a-f-]{36}$/i.test(userId))return res.status(400).json({error:"Compte invalide."});
  try{
    const activation=activationToken();
    const account=await callRpc(req,"reactiver_mot_de_passe_bureau",{_user_id:userId,_password_hash:passwordHash(TEMP_PASSWORD),_activation_token_hash:activation.hash});
    const username=String(account?.username||"");
    const email=String(account?.email||"");
    if(!username||!email)throw new Error("Les informations du compte sont incomplètes.");
    const activationUrl=baseUrl(req)+"/be/activation?username="+encodeURIComponent(username)+"&token="+encodeURIComponent(activation.token);
    const mail=await sendAccessEmail({to:email,username,activationUrl});
    return res.status(200).json({ok:true,emailSent:mail.sent,activationUrl:mail.sent?undefined:activationUrl});
  }catch(error){
    console.error("[LE GARROT] Bureau account reactivation:",error instanceof Error?error.message:"unknown");
    return res.status(400).json({error:error instanceof Error?error.message:"Réactivation impossible."});
  }
}
