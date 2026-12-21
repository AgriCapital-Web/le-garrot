import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppEntryLayout } from "@/components/app/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

type Rpc = { rpc<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: { message: string } | null }> };
type AuthApi = { updateUser(args: { password: string }): Promise<{ data: unknown; error: { message: string } | null }> };

export default function ActivationBureau() {
  const { user, forcePasswordChange } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return <AppEntryLayout><div className="grid min-h-[70svh] place-items-center p-6 text-center"><div><p className="font-semibold text-[#10275a]">Connexion requise</p><p className="mt-2 text-sm text-slate-500">Connectez-vous avec votre identifiant et votre mot de passe temporaire.</p><Link className="mt-4 inline-flex text-sm font-semibold text-[#10275a] underline" to="/be/login">Accéder à la connexion</Link></div></div></AppEntryLayout>;
  if (!forcePasswordChange) return <AppEntryLayout><div className="grid min-h-[70svh] place-items-center"><p className="text-sm text-slate-500">Votre compte est actif. <Link to="/be" className="font-semibold text-[#10275a] underline">Accéder au Bureau Exécutif</Link></p></div></AppEntryLayout>;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (password.length < 10) { setError("Votre nouveau mot de passe doit contenir au moins 10 caractères."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    setBusy(true);
    try {
      const auth = supabase.auth as unknown as AuthApi;
      const rpc = supabase as unknown as Rpc;
      const { error: passwordError } = await auth.updateUser({ password });
      if (passwordError) throw new Error(passwordError.message);
      const { error: activationError } = await rpc.rpc<boolean>("activer_compte_bureau_profil", {
        _first_name: null, _last_name: null, _phone: null, _avatar_url: null, _residence_address: null,
      });
      if (activationError) throw new Error(activationError.message);
      window.location.replace("/be");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le changement du mot de passe a échoué. Réessayez.");
    } finally { setBusy(false); }
  };

  return <AppEntryLayout>
    <main className="grid min-h-[100svh] place-items-center bg-slate-50 px-4 py-8">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#10275a]"><ShieldCheck className="h-7 w-7"/></div>
        <p className="mt-5 text-center text-xs font-bold uppercase tracking-[.16em] text-orange-600">LE GARROT · Bureau Exécutif</p>
        <h1 className="mt-2 text-center text-2xl font-extrabold text-[#10275a]">Changer votre mot de passe</h1>
        <p className="mt-3 text-center text-sm text-slate-600">Pour votre première connexion, choisissez un nouveau mot de passe. Aucune confirmation par e-mail ni autre étape d’activation n’est nécessaire.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Nouveau mot de passe</label><Input required type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Au moins 10 caractères"/></div>
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Confirmer le nouveau mot de passe</label><Input required type="password" minLength={10} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Confirmer le mot de passe"/></div>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" disabled={busy} className="h-11 w-full bg-[#10275a] hover:bg-[#193b7e]">{busy ? "Activation en cours…" : "Valider et accéder au Bureau"}</Button>
        </form>
      </section>
    </main>
  </AppEntryLayout>;
}
