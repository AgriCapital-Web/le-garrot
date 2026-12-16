import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppEntryLayout } from "@/components/app/AppLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { resetAuth } from "@/integrations/neon/reset-auth";
import { useAuth } from "@/lib/auth";
import { resolveAccountEmail } from "@/lib/resolve-account-email";
import { ouvrirAccesMembre } from "@/lib/member-access";

export default function Connexion({ bureau = false }: { bureau?: boolean }) {
  const { user, estBureau } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "reset">("in");
  const [identifiant, setIdentifiant] = useState(() => sp.get("reference") ?? "");
  const [telephone, setTelephone] = useState(() => sp.get("telephone") ?? "");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (bureau && user && !estBureau) void neon.auth.signOut();
  }, [bureau, user, estBureau]);

  if (user && bureau && !estBureau) return <AppEntryLayout><div className="grid min-h-[65vh] place-items-center px-5 text-center text-sm text-slate-500">Ouverture de la connexion au Bureau Exécutif…</div></AppEntryLayout>;
  if (user) return <Navigate to={estBureau ? "/be" : "/me"} replace />;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      if (!backendConfigured) throw new Error("Le service est momentanément indisponible.");
      const value = identifiant.trim();
      if (bureau) {
        if (!value) throw new Error("Saisissez votre nom d’utilisateur.");
        const adresseCompte = await resolveAccountEmail(value.toLowerCase());
        if (mode === "reset") {
          if (!resetAuth) throw new Error("Service de récupération indisponible.");
          const { error } = await resetAuth.forgetPassword.emailOtp({ email: adresseCompte });
          if (error) throw error;
          navigate("/reset?username=" + encodeURIComponent(value) + "&source=bureau");
        } else {
          const { error } = await neon.auth.signInWithPassword({ email: adresseCompte, password: mdp });
          if (error) throw error;
        }
        return;
      }
      if (!value || !telephone.trim()) throw new Error("Renseignez votre identifiant membre et l’un des numéros enregistrés.");
      await ouvrirAccesMembre(value, telephone);
      navigate("/me?welcome=1", { replace: true });
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "La connexion n’a pas abouti. Vérifiez vos informations.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppEntryLayout>
      <div className="flex min-h-[calc(100svh-56px)] items-stretch bg-slate-50">
        <section className="hidden w-[46%] flex-col justify-between bg-[#10275a] px-10 py-10 text-white lg:flex xl:px-16 xl:py-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-orange-300">Mutuelle d’assistance</p>
            <p className="mt-3 text-2xl font-black tracking-tight">LE GARROT <span className="text-orange-300">2.0</span></p>
          </div>
          <div className="max-w-lg">
            <p className="text-sm font-semibold uppercase tracking-[.16em] text-orange-300">{bureau ? "Accès institutionnel" : "Espace personnel"}</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight xl:text-5xl">{bureau ? "Le Bureau Exécutif, dans son espace sécurisé." : "Retrouvez votre espace membre en toute simplicité."}</h1>
            <p className="mt-5 max-w-md text-base leading-7 text-white/75">{bureau ? "Un accès réservé aux personnes habilitées pour assurer la gestion de la mutuelle." : "Consultez vos informations et suivez votre dossier avec vos accès personnels."}</p>
          </div>
          <p className="text-xs text-white/55">Une plateforme numérique au service des membres.</p>
        </section>
        <section className="flex min-w-0 flex-1 items-center justify-center px-4 py-7 sm:px-8 lg:px-12">
          <div className="w-full max-w-[470px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-600">LE GARROT 2.0</p>
              <h1 className="mt-3 text-2xl font-extrabold text-[#10275a] sm:text-3xl">{bureau ? "Connexion au Bureau Exécutif" : "Connexion membre"}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{bureau ? "Accès réservé aux membres autorisés du Bureau Exécutif." : "Saisissez votre identifiant et l’un des numéros de téléphone enregistrés."}</p>
            </div>
            <form onSubmit={envoyer} className="space-y-5 text-left">
              <div className="space-y-2">
                <label htmlFor="identifiant" className="text-sm font-semibold text-slate-700">{bureau ? "Nom d’utilisateur" : "Identifiant membre"}</label>
                <Input id="identifiant" type="text" autoComplete="username" required value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder={bureau ? "Votre nom d’utilisateur" : "Ex. GAR-00001"} className="h-12" />
              </div>
              {bureau ? (mode === "in" && <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-semibold text-slate-700">Mot de passe</label>
                <Input id="password" type="password" autoComplete="current-password" required value={mdp} onChange={(e) => setMdp(e.target.value)} className="h-12" />
              </div>) : <div className="space-y-2">
                <label htmlFor="telephone" className="text-sm font-semibold text-slate-700">Numéro de téléphone</label>
                <Input id="telephone" type="tel" inputMode="tel" autoComplete="tel" required value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+225 07 00 00 00 00" className="h-12" />
              </div>}
              {msg && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{msg}</p>}
              <Button type="submit" className="h-12 w-full text-sm font-bold" disabled={busy || !backendConfigured}>{busy ? "Vérification…" : mode === "reset" ? "Envoyer le code" : bureau ? "Accéder au Bureau Exécutif" : "Accéder à mon espace"}</Button>
              {bureau ? <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <button type="button" className="text-primary underline underline-offset-4" onClick={() => { setMode(mode === "in" ? "reset" : "in"); setMsg(""); }}>{mode === "in" ? "Mot de passe oublié ?" : "Retour à la connexion"}</button>
                <Link to="/" className="text-primary underline underline-offset-4">Retour à l’accueil</Link>
              </div> : <div className="text-center text-sm"><Link to="/join" className="font-semibold text-primary underline underline-offset-4">Faire une demande d’adhésion</Link></div>}
            </form>
          </div>
        </section>
      </div>
    </AppEntryLayout>
  );
}
