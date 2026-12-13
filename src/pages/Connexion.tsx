import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth";

const ROUTES_AUTORISEES = ["/espace", "/adhesion", "/gestion"];

export default function Connexion() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const demandeSuite = sp.get("suite") ?? "/espace";
  const suite = ROUTES_AUTORISEES.includes(demandeSuite) ? demandeSuite : "/espace";
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={suite} replace />;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reinitialiser-mot-de-passe`,
        });
        if (error) throw error;
        setMsg("Si cette adresse est associée à un compte, un lien de réinitialisation vous sera envoyé.");
        return;
      }

      const r = mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password: mdp })
        : await supabase.auth.signUp({
            email,
            password: mdp,
            options: { emailRedirectTo: window.location.origin + suite },
          });

      if (r.error) throw r.error;
      if (mode === "up" && !r.data.session) {
        setMsg("Vérifiez votre e-mail pour confirmer votre compte.");
      }
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Une erreur est survenue. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setMsg("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result?.error) setMsg(result.error.message);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Connexion Google indisponible.");
    }
  };

  const titre = mode === "in" ? "Connexion" : mode === "up" ? "Créer un compte" : "Mot de passe oublié";

  return (
    <SiteLayout>
      <PageTitre
        titre={titre}
        sous={mode === "reset" ? "Recevez un lien sécurisé pour choisir un nouveau mot de passe." : "Accédez à votre Espace Membre."}
      />
      <form onSubmit={envoyer} className="container max-w-md space-y-3 py-12">
        {mode !== "reset" && (
          <Button type="button" variant="outline" className="w-full" onClick={google}>
            Continuer avec Google
          </Button>
        )}
        <Input
          type="email"
          required
          placeholder="E-mail"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {mode !== "reset" && (
          <Input
            type="password"
            required
            minLength={6}
            placeholder="Mot de passe"
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            value={mdp}
            onChange={(e) => setMdp(e.target.value)}
          />
        )}
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
        <Button type="submit" disabled={busy} className="w-full bg-accent text-accent-foreground">
          {busy ? "Veuillez patienter…" : mode === "in" ? "Se connecter" : mode === "up" ? "Créer mon compte" : "Envoyer le lien"}
        </Button>
        {mode === "in" && (
          <button type="button" className="w-full text-sm underline" onClick={() => { setMode("reset"); setMsg(""); }}>
            Mot de passe oublié ?
          </button>
        )}
        <button
          type="button"
          className="w-full text-sm underline"
          onClick={() => { setMode(mode === "up" ? "in" : "up"); setMsg(""); }}
        >
          {mode === "up" ? "Déjà inscrit ? Connectez-vous" : mode === "reset" ? "Retour à la connexion" : "Pas de compte ? Inscrivez-vous"}
        </button>
        {mode === "reset" && <p className="text-center text-xs text-muted-foreground"><Link to="/connexion" className="underline">Revenir à la page de connexion</Link></p>}
      </form>
    </SiteLayout>
  );
}
