import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppEntryLayout } from "@/components/app/AppLayout";
import { neon } from "@/integrations/neon/client";
import { useAuth } from "@/lib/auth";

type Rpc = { rpc<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: { message: string } | null }> };
type AuthApi = {
  updateUser(args: { password: string }): Promise<{ data: unknown; error: { message: string } | null }>;
  signInWithPassword(args: { email: string; password: string }): Promise<{ data: unknown; error: { message: string } | null }>;
  signOut(): Promise<{ error: { message: string } | null }>;
};
type ActivationResult = { email?: string; user_id?: string };

async function hashPassword(password: string) {
  const response = await fetch("/api/auth/hash-password", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }), cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { password_hash?: string; error?: string };
  if (!response.ok || !result.password_hash) throw new Error(result.error || "Impossible de sécuriser le nouveau mot de passe.");
  return result.password_hash;
}

async function photoDataUrl(file: File) {
  if (!file.type.startsWith("image/") || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
    throw new Error("Choisissez une photo JPG, PNG ou WebP.");
  }
  if (file.size > 6 * 1024 * 1024) throw new Error("La photo ne doit pas dépasser 6 Mo.");
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await new Promise<void>((resolve,reject)=>{ image.onload=()=>resolve(); image.onerror=()=>reject(new Error("Lecture de la photo impossible.")); });
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Traitement de la photo indisponible.");
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const result = canvas.toDataURL("image/jpeg",0.76);
    if (result.length > 380000) throw new Error("La photo reste trop volumineuse après compression. Choisissez une autre image.");
    return result;
  } finally { URL.revokeObjectURL(source); }
}

export default function ActivationBureau() {
  const { user, forcePasswordChange } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const username = params.get("username")?.trim().toLowerCase() || "";
  const token = params.get("token") || "";
  const directLink = Boolean(username && token);
  const [firstName,setFirstName]=useState("");
  const [lastName,setLastName]=useState("");
  const [phone,setPhone]=useState("");
  const [address,setAddress]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [photo,setPhoto]=useState<File|null>(null);
  const [photoPreview,setPhotoPreview]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const title = useMemo(()=>directLink?"Finaliser votre accès":"Sécuriser votre compte", [directLink]);

  if (!directLink && !user) return <AppEntryLayout><div className="grid min-h-[70svh] place-items-center p-6 text-center"><div><p className="font-semibold text-[#10275a]">Connexion requise</p><p className="mt-2 text-sm text-slate-500">Connectez-vous avec votre nom d’utilisateur et le mot de passe temporaire.</p><Link className="mt-4 inline-flex text-sm font-semibold text-[#10275a] underline" to="/be/login">Accéder à la connexion</Link></div></div></AppEntryLayout>;
  if (!directLink && user && !forcePasswordChange) return <AppEntryLayout><div className="grid min-h-[70svh] place-items-center"><p className="text-sm text-slate-500">Votre compte est déjà activé. <Link to="/be" className="font-semibold text-[#10275a] underline">Accéder au Bureau Exécutif</Link></p></div></AppEntryLayout>;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    setError("");
    if (password.length < 10) { setError("Votre nouveau mot de passe doit contenir au moins 10 caractères."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    if (!firstName.trim() || !lastName.trim() || !phone.trim() || !address.trim() || !photo) { setError("Renseignez tous les champs et ajoutez votre photo de profil."); return; }
    setBusy(true);
    try {
      const avatarUrl = await photoDataUrl(photo);
      const auth = neon.auth as unknown as AuthApi;
      const rpc = neon as unknown as Rpc;
      if (directLink) {
        const passwordHash = await hashPassword(password);
        const { data, error: rpcError } = await rpc.rpc<ActivationResult>("valider_activation_bureau_lien", {
          _username: username, _token: token, _password_hash: passwordHash,
          _first_name: firstName.trim(), _last_name: lastName.trim(), _phone: phone.trim(),
          _avatar_url: avatarUrl, _residence_address: address.trim(),
        });
        if (rpcError) throw new Error(rpcError.message);
        const email = data?.email;
        if (!email) throw new Error("L’activation est enregistrée, mais l’identifiant de connexion n’a pas été retourné.");
        await auth.signOut();
        const { error: signInError } = await auth.signInWithPassword({ email, password });
        if (signInError) throw new Error("Compte activé. Reconnectez-vous avec votre nouveau mot de passe.");
      } else {
        const { error: passwordError } = await auth.updateUser({ password });
        if (passwordError) throw new Error(passwordError.message);
        const { error: profileError } = await rpc.rpc<boolean>("activer_compte_bureau_profil", {
          _first_name: firstName.trim(), _last_name: lastName.trim(), _phone: phone.trim(),
          _avatar_url: avatarUrl, _residence_address: address.trim(),
        });
        if (profileError) throw new Error(profileError.message);
      }
      window.location.replace("/be");
    } catch (e) {
      setError(e instanceof Error ? e.message : "L’activation du compte a échoué. Réessayez.");
    } finally { setBusy(false); }
  };

  return <AppEntryLayout>
    <main className="min-h-[100svh] bg-slate-50 px-4 py-8 sm:py-12">
      <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#10275a]"><ShieldCheck className="h-7 w-7"/></div>
        <p className="mt-5 text-center text-xs font-bold uppercase tracking-[.16em] text-orange-600">LE GARROT · Bureau Exécutif</p>
        <h1 className="mt-2 text-center text-2xl font-extrabold text-[#10275a]">{title}</h1>
        <p className="mt-2 text-center text-sm leading-6 text-slate-500">{directLink ? "Le lien vous identifie. Définissez votre mot de passe personnel et complétez votre profil pour activer le compte." : "Votre première connexion est reconnue. Remplacez le mot de passe temporaire et renseignez les informations de votre profil."}</p>
        {username&&<p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Nom d’utilisateur : <b className="text-[#10275a]">{username}</b></p>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Nom</label><Input required autoComplete="family-name" value={lastName} onChange={e=>setLastName(e.target.value)} placeholder="Votre nom"/></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Prénoms</label><Input required autoComplete="given-name" value={firstName} onChange={e=>setFirstName(e.target.value)} placeholder="Vos prénoms"/></div>
          </div>
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Numéro de téléphone</label><Input required type="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+225 07 00 00 00 00"/></div>
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Adresse de résidence</label><Input required autoComplete="street-address" value={address} onChange={e=>setAddress(e.target.value)} placeholder="Commune, quartier, repère"/></div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Photo de profil</label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 hover:border-[#10275a]">
              {photoPreview?<img src={photoPreview} alt="Aperçu de la photo de profil" className="h-14 w-14 rounded-full object-cover"/>:<span className="grid h-14 w-14 place-items-center rounded-full bg-slate-100 text-slate-500"><Camera className="h-6 w-6"/></span>}
              <span className="min-w-0"><span className="block text-sm font-semibold text-slate-700">{photo?.name||"Ajouter une photo"}</span><span className="block text-xs text-slate-500">JPG, PNG ou WebP · 6 Mo maximum</span></span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e=>{const file=e.target.files?.[0]||null;setPhoto(file);setPhotoPreview(file?URL.createObjectURL(file):"");}}/>
            </label>
          </div>
          <div className="border-t pt-4">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nouveau mot de passe</label>
            <Input required type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Au moins 10 caractères"/>
          </div>
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Confirmer le nouveau mot de passe</label><Input required type="password" minLength={10} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Confirmer le mot de passe"/></div>
          {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" disabled={busy} className="h-11 w-full bg-[#10275a] hover:bg-[#193b7e]">{busy?"Activation en cours…":"Valider et activer mon compte"}</Button>
        </form>
      </section>
    </main>
  </AppEntryLayout>;
}
