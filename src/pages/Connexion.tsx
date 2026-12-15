import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout } from "@/components/site/SiteLayout";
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
  if (user) return <Navigate to={estBureau ? "/team" : "/me"} replace />;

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

  return <SiteLayout>
    <section className="bg-[#10275a] text-white">
      <div className="container py-10 text-center sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-orange-300">Mutuelle d’assistance LE GARROT</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-balance text-3xl font-extrabold leading-tight sm:text-4xl">{bureau ? "Connexion membre du Bureau" : "Connexion membre"}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">{bureau ? "Accès réservé à l’équipe de gestion." : "Retrouvez votre espace avec votre identifiant membre et l’un de vos numéros enregistrés."}</p>
      </div>
    </section>
    <form onSubmit={envoyer} className="container mx-auto max-w-md space-y-4 py-10 text-left sm:py-12">
      <div className="rounded-xl border border-[#244b7d]/15 bg-[#f4f7fb] p-4 text-sm text-slate-700">
        {bureau
          ? "Accès sécurisé réservé aux membres du bureau."
          : "Votre identifiant membre et votre numéro WhatsApp ou secondaire suffisent. Aucun mot de passe ni code à recevoir."}
      </div>
      <div className="space-y-1">
        <label htmlFor="identifiant" className="text-sm font-medium">{bureau ? "Nom d’utilisateur" : "Identifiant membre"}</label>
        <Input
          id="identifiant"
          type="text"
          autoComplete="username"
          required
          value={identifiant}
          onChange={(e) => setIdentifiant(e.target.value)}
          placeholder={bureau ? "Votre nom d’utilisateur" : "Ex. GAR-00001"}
        />
      </div>
      {bureau ? <>
        {mode === "in" && <div className="space-y-1">
          <label htmlFor="password" className="text-sm font-medium">Mot de passe</label>
          <Input id="password" type="password" autoComplete="current-password" required value={mdp} onChange={(e) => setMdp(e.target.value)} />
        </div>}
      </> : <div className="space-y-1">
        <label htmlFor="telephone" className="text-sm font-medium">Numéro de téléphone</label>
        <Input
          id="telephone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
          placeholder="+225 07 00 00 00 00"
        />
        <p className="text-xs text-muted-foreground">Le numéro WhatsApp et le numéro secondaire enregistrés sont tous les deux acceptés.</p>
      </div>}
      {msg && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{msg}</p>}
      <Button type="submit" className="w-full" disabled={busy || !backendConfigured}>
        {busy ? "Vérification…" : mode === "reset" ? "Envoyer le code" : "Accéder à mon espace"}
      </Button>
      {bureau ? <div className="flex items-center justify-between gap-3 text-sm">
        <button type="button" className="text-primary underline" onClick={() => { setMode(mode === "in" ? "reset" : "in"); setMsg(""); }}>
          {mode === "in" ? "Mot de passe oublié ?" : "Retour à la connexion"}
        </button>
        <Link to="/" className="text-primary underline">Retour à l’accueil</Link>
      </div> : <div className="flex flex-col gap-2 text-center text-sm">
        <Link to="/join" className="text-primary underline">Pas encore adhérent ? Faire une demande</Link>
      </div>}
    </form>
  </SiteLayout>;
}
