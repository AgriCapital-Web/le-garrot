import { supabase } from "@/integrations/supabase/client";

const BUCKET="documents-prives";
const MAX_BYTES=10*1024*1024;
const TYPES=["application/pdf","image/jpeg","image/png","image/webp"];
function safeName(name:string){return name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,90)||"document";}
function contentType(file:File){
 const ext=file.name.toLowerCase().split(".").pop();
 const value=file.type==="image/jpg"?"image/jpeg":file.type||({jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",pdf:"application/pdf"} as Record<string,string>)[ext||""];
 if(!value||!TYPES.includes(value))throw new Error("Format de fichier non accepté.");
 return value;
}
function validateFile(file:File){if(!file.size||file.size>MAX_BYTES)throw new Error("Le fichier doit peser entre 1 octet et 10 Mo.");return contentType(file);}
function validateKey(adhesionId:string,key:string){
 if(!/^[0-9a-f-]{36}$/i.test(adhesionId)||!key.startsWith(adhesionId+"/")||key.includes(".."))throw new Error("Référence du document invalide.");
 return key;
}
async function uploadDocument(adhesionId:string,file:File){
 const type=validateFile(file);if(!/^[0-9a-f-]{36}$/i.test(adhesionId))throw new Error("Identifiant du dossier invalide.");
 const key=adhesionId+"/"+crypto.randomUUID()+"-"+safeName(file.name);
 const {data,error}=await supabase.storage.from(BUCKET).upload(key,file,{contentType:type,upsert:false,cacheControl:"3600"});
 if(error)throw new Error(error.message||"Le stockage Supabase n’a pas pu enregistrer le document.");
 if(!data?.path)throw new Error("Supabase n’a pas confirmé l’enregistrement du document.");
 return data.path;
}
export async function televerserDocument(adhesionId:string,_bucket:"pieces-deces"|"pieces-adhesion",file:File){
 const {data}=await supabase.auth.getSession();if(!data.session)throw new Error("Connexion requise pour téléverser ce document.");
 return uploadDocument(adhesionId,file);
}
export async function televerserDocumentPublic(adhesionId:string,file:File){
 const type=validateFile(file);
 const key=await uploadDocument(adhesionId,file);
 return {key,contentType:type};
}
async function downloadPrivate(key:string,adhesionId?:string){
 if(adhesionId)validateKey(adhesionId,key);
 else if(!/^[0-9a-f-]{36}\/[A-Za-z0-9._/-]{1,180}$/i.test(key)||key.includes(".."))throw new Error("Référence du document invalide.");
 const {data,error}=await supabase.storage.from(BUCKET).download(key);
 if(error||!data)throw new Error(error?.message||"Le document privé est momentanément indisponible.");
 return data;
}
export async function ouvrirDocument(adhesionId:string,_bucket:"pieces-deces"|"pieces-adhesion",key:string){
 const blob=await downloadPrivate(key,adhesionId);const url=URL.createObjectURL(blob);const opened=window.open(url,"_blank","noopener,noreferrer");
 if(!opened){const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.click();}
 window.setTimeout(()=>URL.revokeObjectURL(url),60_000);
}
export async function telechargerDocument(adhesionId:string,_bucket:"pieces-deces"|"pieces-adhesion",key:string):Promise<Blob>{
 return downloadPrivate(key,adhesionId);
}
async function anonymousSession(){
 let session=(await supabase.auth.getSession()).data.session;let created=false;
 if(!session){const result=await supabase.auth.signInAnonymously();if(result.error||!result.data.session)throw new Error("Vérification publique indisponible.");session=result.data.session;created=true;}
 return {session,created};
}
export async function chargerPhotoDecesPublique(dossierId:string):Promise<string>{
 const {session,created}=await anonymousSession();
 try{
  const {data,error}=await supabase.rpc("photo_deces_publique",{_dossier_id:dossierId});
  const key=typeof data==="string"?data:"";
  if(error||!key)throw new Error("Photo de l’annonce indisponible.");
  const {data:blob,error:downloadError}=await supabase.storage.from(BUCKET).download(key);
  if(downloadError||!blob)throw new Error("Photo de l’annonce indisponible.");
  return URL.createObjectURL(blob);
 }finally{if(created)await supabase.auth.signOut();}
}
export async function chargerFicheMembrePublique(membreId:string):Promise<{membre:{id:string;nom:string;numero:string;telephone:string;adresse:string};photo:string}>{
 const {created}=await anonymousSession();
 try{
  const {data,error}=await supabase.rpc("verifier_membre_public",{_membre_id:membreId});
  const membre=(Array.isArray(data)?data[0]:data) as {id:string;nom:string;numero:string;telephone:string;adresse:string;photo_key?:string}|null;
  if(error||!membre?.id)throw new Error("Aucun adhérent vérifiable.");
  let photo="";
  const key=String(membre.photo_key||"");
  if(key){const {data:blob}=await supabase.storage.from(BUCKET).download(key);if(blob)photo=URL.createObjectURL(blob);}
  return {membre:{id:membre.id,nom:membre.nom,numero:membre.numero,telephone:"",adresse:""},photo};
 }finally{if(created)await supabase.auth.signOut();}
}


export async function chargerFicheAdhesionPublique(numero:string):Promise<{membre:{nom:string;numero:string;statut:string};photo:string}>{
 if(!/^GAR-\d{5}$/i.test(numero))throw new Error("Identifiant d’adhésion invalide.");
 const {created}=await anonymousSession();
 try{
  const client=supabase as unknown as {rpc:(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:Error|null}>};
  const {data,error}=await client.rpc("verifier_adhesion_public_par_numero",{_numero:numero.toUpperCase()});
  const membre=(Array.isArray(data)?data[0]:data) as {nom?:string;numero?:string;statut?:string}|null;
  if(error||!membre?.numero)throw new Error("Aucune adhésion vérifiable pour cet identifiant.");
  return {membre:{nom:String(membre.nom||""),numero:String(membre.numero),statut:String(membre.statut||"")},photo:""};
 }finally{if(created)await supabase.auth.signOut();}
}

export async function chargerPhotoProfilMembreCourant():Promise<string>{
 const {data:sessionData}=await supabase.auth.getSession();
 if(!sessionData.session)return "";
 const client=supabase as unknown as {rpc:(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:Error|null}>};
 const {data,error}=await client.rpc("photo_tuteur_profil_courant",{});
 if(error)throw new Error("Photo de profil indisponible.");
 const key=typeof data==="string"?data:"";
 if(!key)return "";
 const {data:blob,error:downloadError}=await supabase.storage.from(BUCKET).download(key);
 if(downloadError||!blob)throw new Error("Photo de profil indisponible.");
 return URL.createObjectURL(blob);
}
