import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { resetAuth } from "@/integrations/neon/reset-auth";
import { useAuth } from "@/lib/auth";

const ROUTES_AUTORISEES = ["/espace", "/adhesion", "/gestion"];
const EMAIL_SUPER_ADMIN = "innocentkoffi1@gmail.com";
const IDENTIFIANT_SUPER_ADMIN = "garrotadmin";

export default function Connexion() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const demandeSuite = sp.get("suite") ?? "/espace";
  const suite = ROUTES_AUTORISEES.includes(demandeSuite) ? demandeSuite : "/espace";
  const [mode, setMode] = useState<"in" | "reset">("in");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState(sp.get("reset") === "success" ? "Votre mot de passe a été modifié. Vous pouvez vous connecter." : "");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={suite} replace />;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      if (!backendConfigured) throw new Error("Service d’authentification indisponible.");

      const identifiant = email.trim().toLowerCase();
      const adresseCompte = identifiant === IDENTIFIANT_SUPER_ADMIN ? EMAIL_SUPER_ADMIN : identifiant;

      if (mode === "reset") {
        if (identifiant !== IDENTIFIANT_SUPER_ADMIN) {
          throw new Error("Nom d’utilisateur inconnu. Vérifiez votre identifiant.");
        }
        if (!resetAuth) throw new Error("Service de récupération indisponible.");
        const { error } = await resetAuth.forgetPassword.emailOtp({ email: adresseCompte });
        if (error) throw error;
        navigate("/reinitialiser-mot-de-passe?email=" + encodeURIComponent(adresseCompte));
      } else {
        const { error } = await neon.auth.signInWithPassword({ email: adresseCompte, password: mdp });
        if (error) throw error;
      }
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "La demande n’a pas abouti. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SiteLayout>
      <PageTitre titre="Connexion" sous="Accédez à votre espace personnel ou à votre espace de gestion." />
      <form onSubmit={envoyer} className="container max-w-md space-y-4 py-12">
        <div className="space-y-1">
          <label htmlFor="email" className="text-sm font-medium">
            {mode === "in" ? "Nom d’utilisateur" : "Nom d’utilisateur"}
          </label>
          <Input
            id="email"
            type="text"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Votre nom d’utilisateur"
          />
        </div>
        {mode === "in" && (
          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium">Mot de passe</label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={mdp}
              onChange={(e) => setMdp(e.target.value)}
            />
          </div>
        )}
        {msg && <p role="status" className="text-sm text-muted-foreground">{msg}</p>}
        <Button type="submit" className="w-full" disabled={busy || !backendConfigured}>
          {busy ? "Veuillez patienter…" : mode === "reset" ? "Envoyer le code" : "Se connecter"}
        </Button>
        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            className="text-primary underline"
            onClick={() => { setMode(mode === "in" ? "reset" : "in"); setMsg(""); setEmail(""); }}
          >
            {mode === "in" ? "Mot de passe oublié ?" : "Retour à la connexion"}
          </button>
          <Link to="/adhesion" className="text-primary underline">Demander une adhésion</Link>
        </div>
      </form>
    </SiteLayout>
  );
}
