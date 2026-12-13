import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export default function ReinitialiserMotDePasse() {
  const { user, pret } = useAuth();
  const navigate = useNavigate();
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (mdp.length < 8) {
      setMsg("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (mdp !== confirmation) {
      setMsg("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: mdp });
      if (error) throw error;
      navigate("/espace", { replace: true });
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "La réinitialisation a échoué. Demandez un nouveau lien.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SiteLayout>
      <PageTitre titre="Nouveau mot de passe" sous="Choisissez un mot de passe sécurisé pour votre compte." />
      {!pret ? (
        <p className="container max-w-md py-12 text-center text-muted-foreground">Vérification du lien…</p>
      ) : !user ? (
        <div className="container max-w-md space-y-4 py-12 text-center">
          <p>Ce lien est invalide ou a expiré. Retournez à la connexion pour demander un nouveau lien.</p>
          <Button asChild className="w-full"><Link to="/connexion">Retour à la connexion</Link></Button>
        </div>
      ) : (
        <form onSubmit={enregistrer} className="container max-w-md space-y-3 py-12">
          <Input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Nouveau mot de passe"
            value={mdp}
            onChange={(e) => setMdp(e.target.value)}
          />
          <Input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Confirmer le mot de passe"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
          {msg && <p role="alert" className="text-sm font-semibold text-destructive">{msg}</p>}
          <Button type="submit" disabled={busy} className="w-full bg-accent text-accent-foreground">
            {busy ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
          </Button>
        </form>
      )}
    </SiteLayout>
  );
}
