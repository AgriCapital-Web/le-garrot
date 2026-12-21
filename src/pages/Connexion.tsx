import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppEntryLayout } from "@/components/app/AppLayout";
import { supabase, supabaseRpc, backendConfigured } from "@/integrations/supabase/client";
import { resetAuth } from "@/integrations/supabase/reset-auth";
import { useAuth } from "@/lib/auth";
import { resolveAccountEmail } from "@/lib/resolve-account-email";
import { ouvrirAccesMembre } from "@/lib/member-access";

export default function Connexion({ bureau = false }: { bureau?: boolean }) {
  const { user, estBureau, forcePasswordChange, pret: authReady, syncSession, clearUser } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const setupSuccess = bureau && sp.get("initialisation") === "success";
  const [mode, setMode] = useState<"in" | "reset">("in");
  const [identifiant, setIdentifiant] = useState(() => sp.get("reference") ?? "");
  const [telephone, setTelephone] = useState(() => sp.get("telephone") ?? "");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [memoriser, setMemoriser] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);

  useEffect(() => {
    if (bureau) return;
    try {
      const stored = localStorage.getItem("garrot-member-login");
      if (!stored) return;
      const values = JSON.parse(stored) as { identifiant?: string; telephone?: string };
      if (values.identifiant) setIdentifiant(values.identifiant);
      if (values.telephone) setTelephone(values.telephone);
      setMemoriser(Boolean(values.identifiant || values.telephone));
    } catch { localStorage.removeItem("garrot-member-login"); }
  }, [bureau]);

  useEffect(() => {
    if (!bureau || !authReady || !user || estBureau || forcePasswordChange || switchingAccount) return;
    setSwitchingAccount(true);
    clearUser();
    navigate("/be/login", { replace: true });
    void supabase.auth.signOut().catch(() => undefined);
  }, [bureau, authReady, user, estBureau, forcePasswordChange, switchingAccount, navigate]);

  if (bureau && user && !estBureau) return <AppEntryLayout><div className="grid min-h-[70svh] place-items-center text-sm text-slate-500">Vérification de votre accès…</div></AppEntryLayout>;
  if (user && !authReady) return <AppEntryLayout><div className="grid min-h-[70svh] place-items-center text-sm text-slate-500">Restauration de votre session…</div></AppEntryLayout>;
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
        if (value.includes("@")) throw new Error("Utilisez votre nom d’utilisateur, pas votre adresse e-mail.");
        const adresseCompte = await resolveAccountEmail(value.toLowerCase());
        if (mode === "reset") {
          if (!resetAuth) throw new Error("Service de récupération indisponible.");
          const { error } = await resetAuth.forgetPassword.emailOtp({ email: adresseCompte });
          if (error) throw error;
          navigate("/reset?username=" + encodeURIComponent(value) + "&source=bureau");
        } else {
          const { error } = await supabase.auth.signInWithPassword({ email: adresseCompte, password: mdp });
          if (error) throw error;
          const state = await supabaseRpc<{ allowed: boolean; needs_activation?: boolean; reason?: string }>("verifier_connexion_bureau", {});
          if (state.error || !state.data?.allowed) {
            await supabase.auth.signOut();
            const reason = state.data?.reason;
            const message = reason === "temporary_password_expired"
              ? "Le mot de passe temporaire a expiré. Demandez au Super Admin de réactiver votre compte."
              : reason === "temporary_password_already_used"
                ? "Ce mot de passe temporaire a déjà été utilisé. Demandez au Super Admin de réactiver votre compte."
                : state.error?.message || "L’autorisation de ce compte n’a pas pu être vérifiée. Réessayez.";
            throw new Error(message);
          }
          await syncSession();
          navigate(state.data.needs_activation ? "/be/activation" : "/be", { replace: true });
        }
        return;
      }
      if (!value || !telephone.trim()) throw new Error("Renseignez votre identifiant membre et l’un des numéros enregistrés.");
      if (memoriser) localStorage.setItem("garrot-member-login", JSON.stringify({ identifiant: value, telephone: telephone.trim() }));
      else localStorage.removeItem("garrot-member-login");
      await ouvrirAccesMembre(value, telephone);
      await syncSession();
      navigate("/me?welcome=1", { replace: true });
    } catch (error) {
      setMsg(error instanceof TypeError ? "Le service de connexion est momentanément injoignable. Réessayez dans quelques instants." : error instanceof Error ? error.message : "La connexion n’a pas abouti. Vérifiez vos informations.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppEntryLayout>
      <div className="grid min-h-[100svh] bg-slate-50 lg:min-h-[100svh] lg:grid-cols-[.92fr_1.08fr]">
        <section className="relative hidden min-w-0 flex-col justify-between overflow-hidden bg-[#10275a] px-8 py-8 text-white lg:flex xl:px-14">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full border border-white/10" />
          <div className="absolute -bottom-36 -left-24 h-96 w-96 rounded-full border border-orange-300/15" />
          <div className="relative z-10 flex items-center gap-3">
            <img src="/logo-le-garrot.png" alt="LE GARROT" className="h-12 w-12 rounded-xl bg-white p-1 object-contain" />
            <span className="text-xs font-bold uppercase tracking-[.18em] text-orange-300">Mutuelle d’assistance</span>
          </div>
          <div className="relative z-10 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-orange-300">{bureau ? "Accès de Gestion" : "Espace Membre"}</p>
            <h1 className="mt-4 max-w-[36rem] text-balance text-3xl font-extrabold leading-[1.12] tracking-tight xl:text-4xl">{bureau ? "Le Bureau Exécutif, dans son espace sécurisé." : "Retrouvez votre espace membre en toute simplicité."}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-white/75">{bureau ? "Un accès réservé aux personnes habilitées pour assurer la gestion de la mutuelle." : "Consultez vos informations et suivez votre dossier avec vos accès personnels."}</p>
          </div>
          <p className="relative z-10 text-sm font-semibold text-white/85">Une plateforme numérique au service des membres. <span className="text-orange-300">— LE GARROT 2.0</span></p>
        </section>

        <section className="flex min-w-0 flex-col items-center px-4 py-5 sm:px-7 lg:px-10 lg:py-4">
          <div className="flex w-full max-w-[520px] flex-1 flex-col justify-center">
            <div className="mb-5 flex items-center gap-3 lg:hidden">
              <img src="/logo-le-garrot.png" alt="LE GARROT" className="h-10 w-10 rounded-lg bg-white object-contain" />
              <span className="text-xs font-extrabold uppercase tracking-[.14em] text-[#10275a]">Mutuelle d’assistance · 2.0</span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_55px_-35px_rgba(16,39,90,.35)] sm:p-7">
              <div className="mb-5">
                {!bureau ? <Link to="/be" className="inline-flex text-xs font-extrabold uppercase tracking-[.16em] text-[#10275a] transition hover:text-orange-600">LE GARROT 2.0</Link> : <p className="text-xs font-extrabold uppercase tracking-[.16em] text-orange-600">Espace sécurisé</p>}
                <h2 className="mt-2 text-[clamp(1.05rem,2.5vw,1.5rem)] font-extrabold leading-tight text-[#10275a] whitespace-nowrap">{bureau ? "Connexion au Bureau Exécutif" : "Connexion membre"}</h2>
                <p className="mt-2 text-xs leading-5 text-slate-600">{bureau ? "Accès réservé aux membres autorisés du Bureau Exécutif." : "Saisissez votre identifiant et l’un des numéros de téléphone enregistrés."}</p>
              </div>

              {setupSuccess && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">Compte administrateur créé avec succès. Vous pouvez maintenant vous connecter avec l’identifiant <strong>garrotadmin</strong> et le mot de passe choisi lors de l’initialisation.</p>}

              <form onSubmit={envoyer} className="space-y-3.5 text-left">
                <div className="space-y-1.5">
                  <label htmlFor="identifiant" className="text-xs font-semibold text-slate-700">{bureau ? "Nom d’utilisateur" : "Identifiant membre"}</label>
                  <Input id="identifiant" type="text" autoComplete="username" required value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder={bureau ? "Votre nom d’utilisateur" : "Ex. GAR-00001"} className="h-11" />
                </div>
                {bureau ? (mode === "in" && <div className="space-y-1.5">
                  <label htmlFor="password" className="text-xs font-semibold text-slate-700">Mot de passe</label>
                  <div className="relative">
                    <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={mdp} onChange={(e) => setMdp(e.target.value)} className="h-11 pr-12" />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-[#10275a]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                </div>) : <div className="space-y-1.5">
                  <label htmlFor="telephone" className="text-xs font-semibold text-slate-700">Numéro de téléphone</label>
                  <Input id="telephone" type="tel" inputMode="tel" autoComplete="tel" required value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+225 07 00 00 00 00" className="h-11" />
                  <label className="mt-2 inline-flex items-center gap-2 text-[11px] font-medium text-slate-600"><input type="checkbox" checked={memoriser} onChange={(e) => setMemoriser(e.target.checked)} className="h-3.5 w-3.5 accent-[#10275a]"/> Mémoriser mes accès sur cet appareil</label>
                </div>}
                {msg && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">{msg}</p>}
                <Button type="submit" className="h-11 w-full bg-[#10275a] text-sm font-bold hover:bg-[#193b78]" disabled={busy || !backendConfigured}>{busy ? "Connexion en cours…" : mode === "reset" ? "Envoyer le code" : "Accéder à votre espace"}</Button>
                {bureau ? <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <button type="button" className="font-semibold text-[#10275a] underline underline-offset-4" onClick={() => { setMode(mode === "in" ? "reset" : "in"); setMsg(""); }}>{mode === "in" ? "Mot de passe oublié ?" : "Retour à la connexion"}</button>
                  <Link to="/" className="text-slate-500 underline underline-offset-4">Retour à l’accueil</Link>
                </div> : <div className="text-center text-xs text-slate-600">Pas encore membre ? <Link to="/join" className="font-bold text-[#10275a] underline underline-offset-4 hover:text-orange-600">Adhérer</Link></div>}
              </form>
            </div>
          </div>
          <div className="w-full max-w-[520px] border-t border-slate-200 py-3 text-center text-[11px] text-slate-500">
            Support · <a className="font-semibold text-[#10275a] hover:text-orange-600" href="tel:+2250502022805">(+225) 05 02 02 28 05</a> / <a className="font-semibold text-[#10275a] hover:text-orange-600" href="tel:+2250709253090">07 09 25 30 90</a>
          </div>
        </section>
      </div>
    </AppEntryLayout>
  );
}
