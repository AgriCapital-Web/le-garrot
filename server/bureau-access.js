async function callRpc(req,name,args){
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;const authorization=req.headers.authorization;
 if(!base||!key||!authorization)throw new Error("AUTH_OR_DATABASE_UNAVAILABLE");
 const response=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(args),cache:"no-store"});
 const payload=await response.json().catch(()=>null);if(!response.ok)throw new Error(payload?.message||payload?.hint||payload?.details||"Accès refusé ou opération impossible.");return payload;
}
function getTrustedOrigin(req){
 const raw=String(req.headers.origin||"").trim();
 if(raw){const parsed=new URL(raw);if(parsed.origin!==raw||parsed.username||parsed.password)throw new Error("Origine de redirection invalide.");if(parsed.protocol!=="https:"&&!["localhost","127.0.0.1"].includes(parsed.hostname))throw new Error("Une origine HTTPS est requise.");return parsed.origin;}
 const host=String(req.headers["x-forwarded-host"]||req.headers.host||"").split(",")[0].trim();
 const proto=String(req.headers["x-forwarded-proto"]||"https").split(",")[0].trim().toLowerCase();
 if(!host||!(proto==="https"||(proto==="http"&&/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host))))throw new Error("Origine de redirection indisponible.");
 return proto+"://"+host;
}
async function supabaseAuthRequest(path,body){
 const base=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");const key=process.env.SUPABASE_ANON_KEY;
 if(!base||!key)throw new Error("Service Supabase Auth indisponible.");
 const response=await fetch(base+path,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),cache:"no-store"});
 const payload=await response.json().catch(()=>null);
 if(!response.ok)throw new Error(payload?.msg||payload?.message||payload?.error_description||payload?.error||"La messagerie Supabase Auth a refusé la demande.");
 return payload||{};
}
async function createSupabaseBureauUser({email,password,username,firstName,lastName,origin}){
 const redirectTo=origin+"/be/login?username="+encodeURIComponent(username);
 const payload=await supabaseAuthRequest("/auth/v1/signup?redirect_to="+encodeURIComponent(redirectTo),{
  email,password,data:{username,first_name:firstName,last_name:lastName,account_type:"bureau"}
 });
 const user=payload.user||payload;
 if(!user?.id)throw new Error("Supabase Auth n’a pas retourné l’identifiant du compte.");
 if(Array.isArray(user.identities)&&user.identities.length===0)throw new Error("Cette adresse e-mail est déjà associée à un compte.");
 let emailSent=Boolean(user.confirmation_sent_at||payload.confirmation_sent_at);
 if(!emailSent&&payload.access_token){
  const recoveryTo=origin+"/reset?recovery=1&username="+encodeURIComponent(username)+"&source=bureau";
  await supabaseAuthRequest("/auth/v1/recover?redirect_to="+encodeURIComponent(recoveryTo),{email});
  emailSent=true;
 }
 return {user,emailSent};
}
async function sendSupabaseRecoveryEmail({email,username,origin}){
 const redirectTo=origin+"/reset?recovery=1&username="+encodeURIComponent(username)+"&source=bureau";
 await supabaseAuthRequest("/auth/v1/recover?redirect_to="+encodeURIComponent(redirectTo),{email});
 return {sent:true};
}
export {callRpc,getTrustedOrigin,createSupabaseBureauUser,sendSupabaseRecoveryEmail};