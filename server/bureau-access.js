function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
async function callRpc(req,name,args){
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;const authorization=req.headers.authorization;
 if(!base||!key||!authorization)throw new Error("AUTH_OR_DATABASE_UNAVAILABLE");
 const response=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(args),cache:"no-store"});
 const payload=await response.json().catch(()=>null);if(!response.ok)throw new Error(payload?.message||payload?.hint||payload?.details||"Accès refusé ou opération impossible.");return payload;
}
async function sendTemporaryAccessEmail({to,username,password}){
 const from=process.env.LE_GARROT_MAIL_FROM;if(!from)return{sent:false,reason:"LE_GARROT_MAIL_FROM_MISSING"};
 const safeUsername=escapeHtml(username),safePassword=escapeHtml(password);
 const html=`<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172b4d"><h2 style="color:#10275a">Accès au Bureau Exécutif — LE GARROT</h2><p>Votre compte du Bureau Exécutif a été créé.</p><p><b>Nom d’utilisateur :</b> ${safeUsername}</p><p><b>Mot de passe temporaire :</b> ${safePassword}</p><p>À votre première connexion, connectez-vous avec ces identifiants puis choisissez un nouveau mot de passe. Aucune confirmation par e-mail n’est requise.</p><p>LE GARROT — Bureau Exécutif</p></div>`;
 const text=`Votre compte LE GARROT est prêt.\nNom d’utilisateur : ${username}\nMot de passe temporaire : ${password}\nCe mot de passe doit être remplacé dès la première connexion.`;
 if(process.env.RESEND_API_KEY){const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject:"Vos accès au Bureau Exécutif — LE GARROT",html,text})});return{sent:r.ok,reason:r.ok?undefined:"RESEND_"+r.status};}
 if(process.env.BREVO_API_KEY){const match=from.match(/^(.*?)<([^>]+)>$/);const sender=match?{name:match[1].trim().replace(/["']/g,""),email:match[2].trim()}:{name:"LE GARROT",email:from.trim()};const r=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":process.env.BREVO_API_KEY,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({sender,to:[{email:to}],subject:"Vos accès au Bureau Exécutif — LE GARROT",htmlContent:html,textContent:text})});return{sent:r.ok,reason:r.ok?undefined:"BREVO_"+r.status};}
 return{sent:false,reason:"MAIL_PROVIDER_NOT_CONFIGURED"};
}
export {callRpc,sendTemporaryAccessEmail};