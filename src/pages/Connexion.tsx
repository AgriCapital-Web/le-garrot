import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { resetAuth } from "@/integrations/neon/reset-auth";
import { useAuth } from "@/lib/auth";
import { resolveAccountEmail } from "@/lib/resolve-account-email";
export default function Connexion({ bureau = false }: { bureau?: boolean }) {
  const { user, estBureau } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "reset">("in");
  const [identifiant, setIdentifiant] = useState("");
  const [mdp, setMdp] = useState("");
  const [afficherMdp, setAfficherMdp] = useState(false);
  const [msg, setMsg] = useState(sp.get("reset") === "success" ? "Votre mot de passe a été modifié. Vous pouvez vous connecter." : "");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={estBureau ? "/admin" : "/me"} replace />;
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    try {
      if (!backendConfigured) throw new Error("Service d’authentification indisponible.");
      const value = identifiant.trim().toLowerCase();
      if (!value) throw new Error(bureau ? "Saisissez votre nom d’utilisateur." : "Saisissez votre adresse e-mail.");
      const adresseCompte = bureau ? await resolveAccountEmail(value) : value;
      if (!bureau && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresseCompte)) throw new Error("Saisissez une adresse e-mail valide.");
      if (mode === "reset") {
        if (!resetAuth) throw new Error("Service de récupération indisponible.");
        const { error } = await resetAuth.forgetPassword.emailOtp({ email: adresseCompte });
        if (error) throw error;
        navigate("/reinitialiser-mot-de-passe?username=" + encodeURIComponent(value) + "&source=" + (bureau ? "bureau" : "member"));
      } else {
        const { error } = await neon.auth.signInWithPassword({ email: adresseCompte, password: mdp });
        if (error) throw error;
      }
    } catch (error) { setMsg(error instanceof Error ? error.message : "La demande n’a pas abouti. Réessayez."); }
    finally { setBusy(false); }
  };
  return <SiteLayout>
    <PageTitre titre={bureau ? "Connexion Bureau" : "Connexion Membre"} sous={bureau ? "Accès réservé à l’équipe de gestion." : "Accédez à votre espace adhérent."} />
    <form onSubmit={envoyer} className="container max-w-md space-y-4 py-12">
      <div className="space-y-1"><label htmlFor="identifiant" className="text-sm font-medium">{bureau ? "Nom d’utilisateur" : "Adresse e-mail"}</label>
        <Input id="identifiant" type={bureau ? "text" : "email"} autoComplete={bureau ? "username" : "email"} required value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder={bureau ? "Votre nom d’utilisateur" : "Votre adresse e-mail"} />
      </div>
      {mode === "in" && <div className="space-y-1"><label htmlFor="password" className="text-sm font-medium">Mot de passe</label><div className="relative">
        <Input id="password" type={afficherMdp ? "text" : "password"} autoComplete="current-password" required value={mdp} onChange={(e) => setMdp(e.target.value)} className="pr-12" />
        <button type="button" onClick={() => setAfficherMdp((v) => !v)} aria-label={afficherMdp ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={afficherMdp} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground">{afficherMdp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
      </div></div>}
      {msg && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{msg}</p>}
      <Button type="submit" className="w-full" disabled={busy || !backendConfigured}>{busy ? "Veuillez patienter…" : mode === "reset" ? "Envoyer le code" : "Se connecter"}</Button>
      <div className="flex items-center justify-between gap-3 text-sm">
        <button type="button" className="text-primary underline" onClick={() => { setMode(mode === "in" ? "reset" : "in"); setMsg(""); }}>{mode === "in" ? "Mot de passe oublié ?" : "Retour à la connexion"}</button>
        {!bureau && <div className="flex flex-wrap justify-end gap-3"><Link to="/inscription-membre" className="text-primary underline">Activer mon espace</Link><Link to="/adhesion" className="text-primary underline">Demander une adhésion</Link></div>}
      </div>
      {bureau && <p className="text-center text-xs text-muted-foreground"><Link to="/" className="underline">Retour à la vitrine</Link></p>}
    </form>
  </SiteLayout>;
}
