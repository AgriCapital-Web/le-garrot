import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { useAuth } from "@/lib/auth";

const AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL as string | undefined)?.replace(/\/$/, "");

async function appelerAuth(path: string, body: Record<string, unknown>) {
  if (!AUTH_URL) throw new Error("Service d’authentification indisponible.");
  const response = await fetch(`${AUTH_URL}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof result.message === "string"
        ? result.message
        : typeof result.error === "string"
          ? result.error
          : "La demande n’a pas abouti. Le lien est peut-être expiré."
    );
  }
  return result;
}

export default function ReinitialiserMotDePasse() {
  const { user, pret, forcePasswordChange } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [ancienMdp, setAncienMdp] = useState("");
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const modeLien = Boolean(token);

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
    if (!modeLien && !ancienMdp) {
      setMsg("Saisissez votre mot de passe actuel.");
      return;
    }

    setBusy(true);
    try {
      if (!backendConfigured) throw new Error("Service d’authentification indisponible.");

      if (modeLien) {
        // Better Auth's recovery endpoint consumes the one-time token from the email.
        // It does not require an existing authenticated session.
        await appelerAuth("reset-password", { token, newPassword: mdp });
      } else {
        if (!user || !forcePasswordChange) {
          throw new Error("La session de changement de mot de passe n’est plus valide.");
        }
        // The Supabase-compatible updateUser method does not support password changes.
        await appelerAuth("change-password", {
          currentPassword: ancienMdp,
          newPassword: mdp,
          revokeOtherSessions: true,
        });
        const { error: roleError } = await neon
          .from("user_roles")
          .update({ force_password_change: false })
          .eq("user_id", user.id);
        if (roleError) throw roleError;
      }

      await neon.auth.signOut();
      navigate("/connexion?reset=success", { replace: true });
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "La réinitialisation a échoué. Demandez un nouveau lien.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SiteLayout>
      <PageTitre
        titre="Nouveau mot de passe"
        sous={modeLien ? "Définissez un nouveau mot de passe pour votre compte." : "Sécurisez votre accès en modifiant votre mot de passe."}
      />
      {!pret ? (
        <p className="container max-w-md py-12 text-center text-muted-foreground">Vérification…</p>
      ) : modeLien || (user && forcePasswordChange) ? (
        <form onSubmit={enregistrer} className="container max-w-md space-y-3 py-12">
          {!modeLien && (
            <Input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Mot de passe actuel"
              value={ancienMdp}
              onChange={(e) => setAncienMdp(e.target.value)}
            />
          )}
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
          <Button type="submit" disabled={busy || !backendConfigured} className="w-full bg-accent text-accent-foreground">
            {busy ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
          </Button>
        </form>
      ) : (
        <div className="container max-w-md space-y-4 py-12 text-center">
          <p>Le lien de réinitialisation est absent, invalide ou expiré. Demandez un nouveau lien depuis la page de connexion.</p>
          <Button asChild className="w-full"><Link to="/connexion">Retour à la connexion</Link></Button>
        </div>
      )}
    </SiteLayout>
  );
}
