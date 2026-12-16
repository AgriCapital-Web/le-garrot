import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppEntryLayout } from "@/components/app/AppLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { resetAuth } from "@/integrations/neon/reset-auth";
import { useAuth } from "@/lib/auth";
import { resolveAccountEmail } from "@/lib/resolve-account-email";
import { ouvrirAccesMembre } from "@/lib/member-access";

const MEMBER_LOGIN_KEY = "garrot.member.login.v2";

export default function Connexion({ bureau = false }: { bureau?: boolean }) {
  const { user, estBureau, pret } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "reset">("in");
  const [identifiant, setIdentifiant] = useState(() => {
    if (bureau) return sp.get("username") ?? "";
    try {
      const saved = JSON.parse(localStorage.getItem(MEMBER_LOGIN_KEY) || "{}") as { identifiant?: string; telephone?: string };
      return sp.get("reference") ?? saved.identifiant ?? "";
    } catch { return sp.get("reference") ?? ""; }
  });
  const [telephone, setTelephone] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(MEMBER_LOGIN_KEY) || "{}") as { telephone?: string };
      return sp.get("telephone") ?? saved.telephone ?? "";
    } catch { return sp.get("telephone") ?? ""; }
  });
  const [mdp, setMdp] = useState("");
  const [voirMdp, setVoirMdp] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [fermetureSession, setFermetureSession] = useState(false);

  useEffect(() => {
    if (!bureau || !user || !pret || estBureau) return;
    let actif = true;
    setFermetureSession(true);
    void neon.auth.signOut({ scope: "local" }).finally(() => { if (actif) setFermetureSession(false); });
    return () => { actif = false; };
  }, [bureau, user, estBureau, pret]);

  if (user && !pret) return <AppEntryLayout><div className="grid min-h-[55svh] place-items-center px-5 text-center text-sm text-slate-500">Vérification de vos accès…</div></AppEntryLayout>;
  if (user && bureau && !estBureau) return <AppEntryLayout><div className="grid min-h-[55svh] place-items-center px-5 text-center text-sm text-slate-500">{fermetureSession ? "Fermeture de la session précédente…" : "Préparation de la connexion…"}</div></AppEntryLayout>;
  if (user) return <Navigate to={estBureau ? "/be" : "/me"} replace />;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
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
          navigate("/be", { replace: true });
        }
        return;
      }
      if (!value || !telephone.trim()) throw new Error("Renseignez votre identifiant membre et l’un des numéros enregistrés.");
      localStorage.setItem(MEMBER_LOGIN_KEY, JSON.stringify({ identifiant: value.toUpperCase(), telephone: telephone.trim() }));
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
      <div className="grid min-h-[100svh] grid-cols-1 bg-slate-50 lg:grid-cols-[46%_54%]">
        <section className="hidden min-w-0 flex-col justify-between bg-[#10275a] px-8 py-8 text-white lg:flex xl:px-14">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-orange-300">Mutuelle d’assistance</p>
          </div>
          <div className="w-full max-w-[42rem]">
            <p className="text-sm font-semibold uppercase tracking-[.16em] text-orange-300">{bureau ? "Accès institutionnel" : "Espace personnel"}</p>
            <h1 className="mt-4 text-[clamp(2rem,3.2vw,3.35rem)] font-extrabold leading-[1.12] tracking-tight">{bureau ? "Le Bureau Exécutif, dans son espace sécurisé." : "Retrouvez votre espace membre en toute simplicité."}</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/75">{bureau ? "Accès réservé aux personnes habilitées pour assurer la gestion de la mutuelle." : "Saisissez votre identifiant et l’un des numéros de téléphone enregistrés."}</p>
          </div>
          <p className="text-sm font-semibold text-white/85">Une plateforme numérique au service des membres. <span className="font-extrabold text-orange-300">— LE GARROT 2.0</span></p>
        </section>

        <section className="flex min-w-0 items-center justify-center px-4 py-4 sm:px-8 lg:justify-start lg:pl-16 lg:pr-8 lg:py-6">
          <div className="w-full max-w-[470px]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_55px_-32px_rgba(16,39,90,.35)] sm:p-7">
              <div className="mb-5">
                <Link to="/be" className="inline-flex items-center gap-2 text-xs font-extrabold tracking-[.14em] text-[#10275a] focus-visible:outline-offset-4" aria-label="LE GARROT 2.0">
                  <span>LE GARROT <span className="text-orange-500">2.0</span></span>
                </Link>
                <h1 className="mt-3 whitespace-nowrap text-[clamp(1rem,2.1vw,1.55rem)] font-extrabold leading-tight tracking-tight text-[#10275a]">{bureau ? "Connexion au Bureau Exécutif" : "Connexion membre"}</h1>
                <p className="mt-2 text-xs leading-5 text-slate-600 lg:whitespace-nowrap">{bureau ? "Accès réservé aux membres autorisés du Bureau Exécutif." : "Saisissez votre identifiant et l’un des numéros de téléphone enregistrés."}</p>
              </div>

              <form onSubmit={envoyer} className="space-y-4 text-left">
                <div className="space-y-1.5">
                  <label htmlFor="identifiant" className="text-sm font-semibold text-slate-700">{bureau ? "Nom d’utilisateur" : "Identifiant membre"}</label>
                  <Input id="identifiant" type="text" autoComplete="username" required value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder={bureau ? "Votre nom d’utilisateur" : "Ex. GAR-00001"} className="h-11" />
                </div>
                {bureau ? (mode === "in" && <div className="space-y-1.5">
                  <label htmlFor="password" className="text-sm font-semibold text-slate-700">Mot de passe</label>
                  <div className="relative">
                    <Input id="password" type={voirMdp ? "text" : "password"} autoComplete="current-password" required value={mdp} onChange={(e) => setMdp(e.target.value)} className="h-11 pr-12" />
                    <button type="button" onClick={() => setVoirMdp((v) => !v)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-[#10275a]" aria-label={voirMdp ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={voirMdp}>{voirMdp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                </div>) : <div className="space-y-1.5">
                  <label htmlFor="telephone" className="text-sm font-semibold text-slate-700">Numéro de téléphone</label>
                  <Input id="telephone" type="tel" inputMode="tel" autoComplete="tel" required value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+225 07 00 00 00 00" className="h-11" />
                </div>}
                {msg && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{msg}</p>}
                <Button type="submit" className="h-11 w-full text-sm font-bold" disabled={busy || !backendConfigured}>{busy ? "Connexion en cours…" : mode === "reset" ? "Envoyer le code" : bureau ? "Accéder" : "Accéder à mon espace"}</Button>
                {bureau ? <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <button type="button" className="text-primary underline underline-offset-4" onClick={() => { setMode(mode === "in" ? "reset" : "in"); setMsg(""); }}>{mode === "in" ? "Mot de passe oublié ?" : "Retour à la connexion"}</button>
                  <Link to="/" className="text-primary underline underline-offset-4">Retour à l’accueil</Link>
                </div> : <div className="text-center text-sm"><Link to="/join" className="font-semibold text-primary underline underline-offset-4">Adhérer</Link></div>}
              </form>
              <div className="mt-5 border-t border-slate-100 pt-3 text-center text-xs text-slate-500 sm:text-left">
                Support · <a className="font-semibold text-slate-700 hover:text-[#10275a]" href="tel:+2250502022805">(+225) 05 02 02 28 05</a> / <a className="font-semibold text-slate-700 hover:text-[#10275a]" href="tel:+2250709253090">07 09 25 30 90</a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppEntryLayout>
  );
}
