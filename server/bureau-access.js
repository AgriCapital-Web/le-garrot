function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
async function callRpc(req,name,args){
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;const authorization=req.headers.authorization;
 if(!base||!key||!authorization)throw new Error("AUTH_OR_DATABASE_UNAVAILABLE");
 const response=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(args),cache:"no-store"});
 const payload=await response.json().catch(()=>null);if(!response.ok)throw new Error(payload?.message||payload?.hint||payload?.details||"Accès refusé ou opération impossible.");return payload;
}
async function sendBureauAccessLinkEmail({to,username,actionLink,kind}){
 const from=process.env.LE_GARROT_MAIL_FROM;if(!from)return{sent:false,reason:"LE_GARROT_MAIL_FROM_MISSING"};
 const safeUsername=escapeHtml(username),safeLink=escapeHtml(actionLink);
 const isInvite=kind==="invite";
 const subject=isInvite?"Votre accès au Bureau Exécutif — LE GARROT":"Réinitialisation de votre accès — LE GARROT";
 const title=isInvite?"Votre compte du Bureau Exécutif est prêt":"Réinitialisation de votre mot de passe";
 const action=isInvite?"Créer mon mot de passe":"Choisir un nouveau mot de passe";
 const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172b4d"><h2 style="color:#10275a">LE GARROT · Bureau Exécutif</h2><h3>'+title+'</h3><p>Nom d’utilisateur : <strong>'+safeUsername+'</strong></p><p>Utilisez le bouton ci-dessous pour définir votre mot de passe personnel. Aucun mot de passe temporaire ne vous est communiqué.</p><p style="margin:28px 0"><a href="'+safeLink+'" style="display:inline-block;background:#10275a;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:bold">'+action+'</a></p><p>Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :</p><p style="word-break:break-all">'+safeLink+'</p><p>Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p><p>LE GARROT — Bureau Exécutif</p></div>';
 const text='LE GARROT — Bureau Exécutif\n'+title+'\nNom d’utilisateur : '+username+'\n\n'+action+' : '+actionLink+'\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message.';
 if(process.env.RESEND_API_KEY){const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject,html,text})});return{sent:r.ok,reason:r.ok?undefined:"RESEND_"+r.status};}
 if(process.env.BREVO_API_KEY){const match=from.match(/^(.*?)<([^>]+)>$/);const sender=match?{name:match[1].trim().replace(/["']/g,""),email:match[2].trim()}:{name:"LE GARROT",email:from.trim()};const r=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":process.env.BREVO_API_KEY,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({sender,to:[{email:to}],subject,htmlContent:html,textContent:text})});return{sent:r.ok,reason:r.ok?undefined:"BREVO_"+r.status};}
 return{sent:false,reason:"MAIL_PROVIDER_NOT_CONFIGURED"};
}
function getTrustedOrigin(req){
 const raw=String(req.headers.origin||"").trim();
 if(raw){const parsed=new URL(raw);if(parsed.origin!==raw||parsed.username||parsed.password)throw new Error("Origine de redirection invalide.");if(parsed.protocol!=="https:"&&!["localhost","127.0.0.1"].includes(parsed.hostname))throw new Error("Une origine HTTPS est requise.");return parsed.origin;}
 const host=String(req.headers["x-forwarded-host"]||req.headers.host||"").split(",")[0].trim();
 const proto=String(req.headers["x-forwarded-proto"]||"https").split(",")[0].trim().toLowerCase();
 if(!host||!(proto==="https"||(proto==="http"&&/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host))))throw new Error("Origine de redirection indisponible.");
 return proto+"://"+host;
}
async function generateBureauActionLink({email,username,kind,origin}){
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key)throw new Error("Configuration administrative Supabase Auth indisponible.");
 const redirectTo=origin+"/reset?recovery=1&username="+encodeURIComponent(username)+"&source=bureau";
 const response=await fetch(base+"/auth/v1/admin/generate_link",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({type:kind,email,data:{username,account_type:"bureau"},redirect_to:redirectTo}),cache:"no-store"});
 const payload=await response.json().catch(()=>null);
 if(!response.ok)throw new Error(payload?.msg||payload?.message||payload?.error_description||"La génération du lien Supabase Auth a échoué.");
 const actionLink=payload?.action_link||payload?.properties?.action_link;
 const user=payload?.user||payload;
 if(!actionLink||typeof actionLink!=="string")throw new Error("Supabase Auth n’a pas retourné de lien exploitable.");
 return{actionLink,user};
}
export {callRpc,sendBureauAccessLinkEmail,getTrustedOrigin,generateBureauActionLink};