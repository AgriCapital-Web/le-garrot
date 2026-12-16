import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, useParams, Link } from "react-router-dom";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout } from "@/components/site/SiteLayout";
import { neon } from "@/integrations/neon/client";
import { accepterInvitationAdmin } from "@/lib/admin-invitations";
type InvitationInfo = { email: string; role_name: string; expires_at: string; status: string };
type RpcClient = { rpc<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: { message: string } | null }> };
type AuthClient = {
  signUp(args: { email: string; password: string; options: { data: Record<string,string>; emailRedirectTo: string } }): Promise<{ data: unknown; error: { message: string } | null }>;
  verifyOtp(args: { email: string; token: string; type: "signup" }): Promise<{ data: unknown; error: { message: string } | null }>;
  signInWithPassword(args: { email: string; password: string }): Promise<{ data: unknown; error: { message: string } | null }>;
  signOut(): Promise<{ error: { message: string } | null }>;
};
export default function InvitationAdmin() {
  const [params] = useSearchParams(); const routeParams = useParams(); const navigate = useNavigate();
  const invitationId = params.get("invitationId") ?? params.get("id") ?? routeParams.id ?? "";
  const [invitation,setInvitation]=useState<InvitationInfo|null>(null);
  const [username,setUsername]=useState(""); const [password,setPassword]=useState(""); const [confirm,setConfirm]=useState(""); const [otp,setOtp]=useState("");
  const [step,setStep]=useState<"create"|"verify"|"existing">("create"); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;if(!invitationId){setError("Le lien d’invitation est incomplet.");return;}
    void (neon as unknown as RpcClient).rpc<InvitationInfo[]>("obtenir_invitation_admin",{_invitation_id:invitationId})
      .then(({data,error:rpcError})=>{if(!active)return;if(rpcError)throw new Error(rpcError.message);const item=Array.isArray(data)?data[0]:null;if(!item)throw new Error("Cette invitation n’existe pas.");if(item.status!=="pending"||new Date(item.expires_at).getTime()<=Date.now())throw new Error("Cette invitation est expirée ou a déjà été utilisée.");setInvitation(item);})
      .catch(e=>{if(active)setError(e instanceof Error?e.message:"Invitation indisponible.");});
    return()=>{active=false;};
  },[invitationId]);
  const auth=neon.auth as unknown as AuthClient;
  const terminer=async()=>{await accepterInvitationAdmin(invitationId,username.trim());await auth.signOut();navigate("/be/login?invitation=activee",{replace:true});};
  const creerCompte=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError("");try{
    if(!invitation)throw new Error("Invitation indisponible.");if(!/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/.test(username.trim()))throw new Error("Le nom d’utilisateur doit contenir 3 à 40 caractères : lettres, chiffres, point, tiret ou souligné.");if(password.length<10)throw new Error("Choisissez un mot de passe d’au moins 10 caractères.");if(password!==confirm)throw new Error("Les deux mots de passe ne correspondent pas.");
    if(step==="create"){const {error:e}=await auth.signUp({email:invitation.email,password,options:{data:{name:username.trim(),username:username.trim()},emailRedirectTo:window.location.href}});if(e)throw new Error(e.message);setStep("verify");return;}
    if(!/^\d{6}$/.test(otp.trim()))throw new Error("Saisissez le code à 6 chiffres reçu par e-mail.");
    const {error:ve}=await auth.verifyOtp({email:invitation.email,token:otp.trim(),type:"signup"});if(ve)throw new Error(ve.message);
    const {error:le}=await auth.signInWithPassword({email:invitation.email,password});if(le)throw new Error(le.message);await terminer();
  }catch(e){setError(e instanceof Error?e.message:"Activation impossible.");}finally{setBusy(false);}};
  const connecter=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError("");try{if(!invitation)throw new Error("Invitation indisponible.");if(!/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/.test(username.trim()))throw new Error("Saisissez le nom d’utilisateur associé à votre compte.");const {error:e}=await auth.signInWithPassword({email:invitation.email,password});if(e)throw new Error(e.message);await terminer();}catch(e){setError(e instanceof Error?e.message:"Connexion impossible.");}finally{setBusy(false);}};
  return <SiteLayout><section className="min-h-[calc(100vh-220px)] bg-slate-50 px-4 py-10 sm:py-14"><div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#10275a]"><ShieldCheck className="h-7 w-7"/></div>
    <p className="mt-5 text-center text-xs font-bold uppercase tracking-[.16em] text-orange-600">Accès au Bureau Exécutif</p><h1 className="mt-2 text-center text-2xl font-extrabold text-[#10275a]">Activer votre compte</h1>
    {invitation&&<div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm"><p className="font-semibold text-slate-800">{invitation.email}</p><p className="mt-1 text-slate-500">Rôle attribué : <b className="text-[#10275a]">{invitation.role_name}</b></p></div>}
    {error&&<p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {invitation&&step!=="existing"?<form onSubmit={creerCompte} className="mt-6 space-y-4">
      {step==="create"&&<><div><label className="mb-1 block text-sm font-medium">Nom d’utilisateur</label><Input required minLength={3} maxLength={40} autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Ex. jean.kouassi"/></div><div><label className="mb-1 block text-sm font-medium">Mot de passe</label><Input required type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></div><div><label className="mb-1 block text-sm font-medium">Confirmer le mot de passe</label><Input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></div></>}
      {step==="verify"&&<><div><label className="mb-1 block text-sm font-medium">Code de vérification reçu par e-mail</label><Input required inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="000000"/></div><p className="text-xs leading-5 text-slate-500">Votre adresse doit être vérifiée avant l’activation des accès.</p></>}
      <Button type="submit" className="w-full bg-[#10275a] hover:bg-[#193b7e]" disabled={busy}>{busy?"Veuillez patienter…":step==="create"?"Créer mon compte":"Vérifier et activer"}</Button>
    </form>:invitation&&<form onSubmit={connecter} className="mt-6 space-y-4"><div><label className="mb-1 block text-sm font-medium">Nom d’utilisateur</label><Input required minLength={3} maxLength={40} autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Votre nom d’utilisateur"/></div><div><label className="mb-1 block text-sm font-medium">Mot de passe du compte</label><Input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></div><Button type="submit" className="w-full bg-[#10275a] hover:bg-[#193b7e]" disabled={busy}>{busy?"Activation…":"Se connecter et accepter l’invitation"}</Button></form>}
    {step!=="verify"&&<button type="button" onClick={()=>{setStep(step==="existing"?"create":"existing");setError("");}} className="mt-5 w-full text-center text-sm font-semibold text-[#244b87] underline">{step==="existing"?"Créer un nouveau compte":"J’ai déjà un compte"}</button>}
    <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-600"/> Accès activé uniquement après vérification de l’invitation.</div><Link to="/" className="mt-5 block text-center text-sm text-slate-500 hover:text-[#10275a]">Retour au site</Link>
  </div></section></SiteLayout>;
}