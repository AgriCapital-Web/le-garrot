import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeft, Camera, Save, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

type Profile = { first_name: string | null; last_name: string | null; phone: string | null; avatar_url: string | null; residence_address: string | null };
type ProfileClient = {
  from: (table: "user_profiles") => {
    select: (columns: string) => { eq: (column: string, value: string) => { maybeSingle: () => Promise<{ data: Profile | null; error: { message: string } | null }> } };
    update: (values: Record<string, unknown>) => { eq: (column: string, value: string) => { select: (columns: string) => { maybeSingle: () => Promise<{ data: { user_id: string } | null; error: { message: string } | null }> } } };
  };
};

export default function ProfilBureau() {
  const { user } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [avatarKey, setAvatarKey] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef("");

  const replacePreview = (blob: Blob) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = URL.createObjectURL(blob);
    previewRef.current = url;
    setPhoto(url);
  };

  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const client = supabase as unknown as ProfileClient;
        const { data, error: readError } = await client.from("user_profiles").select("first_name,last_name,phone,avatar_url,residence_address").eq("user_id", user.id).maybeSingle();
        if (readError) throw new Error(readError.message);
        if (!data) throw new Error("Votre profil Bureau est introuvable. Contactez le super administrateur.");
        if (!active) return;
        setFirstName(data.first_name || "");
        setLastName(data.last_name || "");
        setPhone(data.phone || "");
        setAddress(data.residence_address || "");
        setAvatarKey(data.avatar_url || "");
        if (data.avatar_url) {
          if (/^https?:\/\//i.test(data.avatar_url)) setPhoto(data.avatar_url);
          else {
            const { data: blob, error: downloadError } = await supabase.storage.from("documents-prives").download(data.avatar_url);
            if (!downloadError && blob && active) replacePreview(blob);
          }
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Impossible de charger votre profil.");
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [user?.id]);

  const choosePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setError(""); setNotice("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Choisissez une photo JPG, PNG ou WEBP."); return; }
    if (file.size > 5 * 1024 * 1024) { setError("La photo ne doit pas dépasser 5 Mo."); return; }
    setPhotoFile(file);
    replacePreview(file);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!user?.id || busy) return;
    setError(""); setNotice("");
    if (firstName.trim().length < 2 || lastName.trim().length < 2) { setError("Le prénom et le nom doivent contenir au moins 2 caractères."); return; }
    if (phone.trim().length < 8) { setError("Renseignez un numéro de téléphone valide."); return; }
    if (address.trim().length > 240) { setError("L’adresse de résidence ne doit pas dépasser 240 caractères."); return; }
    setBusy(true);
    let uploadedKey = "";
    try {
      let nextAvatarKey = avatarKey;
      if (photoFile) {
        const extension = photoFile.type === "image/jpeg" ? "jpg" : photoFile.type === "image/png" ? "png" : "webp";
        uploadedKey = `profils-bureau/${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("documents-prives").upload(uploadedKey, photoFile, { contentType: photoFile.type, cacheControl: "3600", upsert: false });
        if (uploadError) throw new Error(uploadError.message);
        nextAvatarKey = uploadedKey;
      }
      const client = supabase as unknown as ProfileClient;
      const { data, error: saveError } = await client.from("user_profiles").update({
        first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim(),
        residence_address: address.trim() || null, avatar_url: nextAvatarKey || null, updated_at: new Date().toISOString(),
      }).eq("user_id", user.id).select("user_id").maybeSingle();
      if (saveError) throw new Error(saveError.message);
      if (!data?.user_id) throw new Error("Aucune modification n’a été enregistrée. Vérifiez les autorisations du profil.");
      if (uploadedKey && avatarKey && avatarKey.startsWith(`profils-bureau/${user.id}/`)) await supabase.storage.from("documents-prives").remove([avatarKey]);
      setAvatarKey(nextAvatarKey);
      setPhotoFile(null);
      window.dispatchEvent(new CustomEvent("garrot-bureau-profile-updated"));
      setNotice("Votre profil a été mis à jour.");
    } catch (e) {
      if (uploadedKey) await supabase.storage.from("documents-prives").remove([uploadedKey]);
      setError(e instanceof Error ? e.message : "La mise à jour du profil a échoué.");
    } finally { setBusy(false); }
  };

  return <BureauAppLayout>
    <div className="border-b bg-white px-5 py-6 sm:px-8">
      <Link to="/be" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#10275a]"><ArrowLeft className="h-4 w-4"/> Retour au Bureau Exécutif</Link>
      <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-600">Espace personnel</p>
      <h1 className="mt-1 text-2xl font-extrabold text-[#10275a]">Mon profil</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">Mettez à jour vos coordonnées et votre photo. Seules les informations de votre propre compte sont modifiables.</p>
    </div>
    <div className="mx-auto max-w-3xl p-4 sm:p-8">
      <form onSubmit={save} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {loading ? <p className="py-8 text-center text-sm text-slate-500">Chargement de votre profil…</p> : <>
          <div className="flex flex-col items-center gap-3 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
            <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-slate-200 bg-slate-100 text-[#10275a]">
              {photo ? <img src={photo} alt="Aperçu de votre photo de profil" className="h-full w-full object-cover"/> : <UserRound className="h-10 w-10"/>}
            </div>
            <div className="text-center sm:text-left">
              <p className="font-bold text-[#10275a]">Photo de profil</p>
              <p className="mt-1 text-xs text-slate-500">JPG, PNG ou WEBP · 5 Mo maximum</p>
              <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={choosePhoto}/>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => inputRef.current?.click()}><Camera className="mr-2 h-4 w-4"/>Choisir une photo</Button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="mb-1.5 block text-sm font-semibold text-slate-700">Prénom(s) *</label><Input required minLength={2} autoComplete="given-name" value={firstName} onChange={e=>setFirstName(e.target.value)} placeholder="Vos prénom(s)"/></div>
            <div><label className="mb-1.5 block text-sm font-semibold text-slate-700">Nom *</label><Input required minLength={2} autoComplete="family-name" value={lastName} onChange={e=>setLastName(e.target.value)} placeholder="Votre nom"/></div>
            <div className="sm:col-span-2"><label className="mb-1.5 block text-sm font-semibold text-slate-700">Numéro de téléphone *</label><Input required autoComplete="tel" inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+225 07 00 00 00 00"/></div>
            <div className="sm:col-span-2"><label className="mb-1.5 block text-sm font-semibold text-slate-700">Adresse de résidence</label><textarea rows={3} maxLength={240} value={address} onChange={e=>setAddress(e.target.value)} placeholder="Commune, quartier, rue, repère…" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"/></div>
          </div>
        </>}
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {!loading && <div className="flex justify-end border-t border-slate-100 pt-4"><Button type="submit" disabled={busy} className="bg-[#10275a] hover:bg-[#193b7e]"><Save className="mr-2 h-4 w-4"/>{busy ? "Enregistrement…" : "Enregistrer mon profil"}</Button></div>}
      </form>
    </div>
  </BureauAppLayout>;
}
