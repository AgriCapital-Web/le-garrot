import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthAwareLayout } from "@/components/app/AppLayout";
import { PageTitre } from "@/components/site/SiteLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { resetAuth } from "@/integrations/neon/reset-auth";
import { useAuth } from "@/lib/auth";
import { resolveAccountEmail } from "@/lib/resolve-account-email";

export default function ReinitialiserMotDePasse() {
  const { user, pret, forcePasswordChange, estBureau } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [identifiant, setIdentifiant] = useState(params.get("username") ?? "");
  const [afficherMdp, setAfficherMdp] = useState(false);
  const [otp, setOtp] = useState("");
  const [ancienMdp, setAncienMdp] = useState("");
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const modeOtp = Boolean(params.get("username") || params.get("email"));

  const demanderCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const nomUtilisateur = identifiant.trim().toLowerCase();
    if (!nomUtilisateur) {
      setMsg("Saisissez votre nom d’utilisateur ou votre adresse e-mail.");
      return;
    }
    setBusy(true);
    try {
      if (!backendConfigured || !resetAuth) throw new Error("Service d’authentification indisponible.");
      const adresse = await resolveAccountEmail(nomUtilisateur);
      const { error } = await resetAuth.forgetPassword.emailOtp({ email: adresse });
      if (error) throw error;
      navigate("/reinitialiser-mot-de-passe?username=" + encodeURIComponent(nomUtilisateur) + "&source=" + (params.get("source") || "member"), { replace: true });
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "L’envoi du code a échoué. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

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
    if (!modeOtp && !ancienMdp) {
      setMsg("Saisissez votre mot de passe actuel.");
      return;
    }
    if (modeOtp && !/^\d{6}$/.test(otp.trim())) {
      setMsg("Saisissez le code à 6 chiffres reçu par e-mail.");
      return;
    }

    setBusy(true);
    try {
      if (!backendConfigured || !resetAuth) throw new Error("Service d’authentification indisponible.");

      if (modeOtp) {
        const adresse = params.get("email")?.trim().toLowerCase() || await resolveAccountEmail(identifiant.trim().toLowerCase());

        const { data: verification, error: verificationError } =
          await resetAuth.emailOtp.checkVerificationOtp({
            email: adresse,
            otp: otp.trim(),
            type: "forget-password",
          });
        if (verificationError) throw verificationError;
        if (!verification?.success) throw new Error("Le code est invalide ou a expiré. Demandez un nouveau code.");

        const { error } = await resetAuth.emailOtp.resetPassword({
          email: adresse,
          otp: otp.trim(),
          password: mdp,
        });
        if (error) throw error;
      } else {
        if (!user || !forcePasswordChange) {
          throw new Error("La session de changement de mot de passe n’est plus valide.");
        }
        const { error } = await resetAuth.changePassword({
          currentPassword: ancienMdp,
          newPassword: mdp,
          revokeOtherSessions: true,
        });
        if (error) throw error;

        const { error: roleError } = await neon
          .from("user_roles")
          .update({ force_password_change: false })
          .eq("user_id", user.id);
        if (roleError) throw roleError;

        await resetAuth.signOut();
      }

      navigate((params.get("source") === "bureau" || estBureau ? "/bureau/connexion" : "/connexion") + "?reset=success", { replace: true });
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "La réinitialisation a échoué. Demandez un nouveau code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthAwareLayout area={user ? (estBureau ? "bureau" : "member") : "public"}>
      {user ? <div className="border-b bg-white px-6 py-6"><h1 className="text-2xl font-bold">Nouveau mot de passe</h1></div> : <PageTitre titre="Nouveau mot de passe" sous={modeOtp ? "Saisissez le code envoyé à l’adresse associée à votre compte, puis choisissez votre nouveau mot de passe." : "Sécurisez votre accès en modifiant votre mot de passe."} />}
      {!pret ? (
        <p className="container max-w-md py-12 text-center text-muted-foreground">Vérification…</p>
      ) : modeOtp || (user && forcePasswordChange) ? (
        <form onSubmit={enregistrer} className="container max-w-md space-y-3 py-12">
          {modeOtp ? (
            <>
              <div className="rounded-md border p-3 text-sm">
                Compte : <strong>{identifiant || "Votre compte"}</strong>
                <p className="mt-1 text-muted-foreground">Le code est envoyé à l’adresse e-mail associée à ce compte.</p>
              </div>
              <div className="space-y-1">
                <label htmlFor="reset-otp" className="text-sm font-medium">Code de vérification</label>
                <Input id="reset-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Code à 6 chiffres" />
              </div>
            </>
          ) : (
            <div className="relative"><Input type={afficherMdp ? "text" : "password"} required autoComplete="current-password" placeholder="Mot de passe actuel" value={ancienMdp} onChange={(e) => setAncienMdp(e.target.value)} className="pr-12" /><button type="button" onClick={() => setAfficherMdp((v) => !v)} aria-label={afficherMdp ? "Masquer les mots de passe" : "Afficher les mots de passe"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground">{afficherMdp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
          )}
          <div className="relative"><Input type={afficherMdp ? "text" : "password"} required minLength={8} autoComplete="new-password" placeholder="Nouveau mot de passe" value={mdp} onChange={(e) => setMdp(e.target.value)} className="pr-12" /><button type="button" onClick={() => setAfficherMdp((v) => !v)} aria-label={afficherMdp ? "Masquer les mots de passe" : "Afficher les mots de passe"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground">{afficherMdp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
          <div className="relative"><Input type={afficherMdp ? "text" : "password"} required minLength={8} autoComplete="new-password" placeholder="Confirmer le mot de passe" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="pr-12" /><button type="button" onClick={() => setAfficherMdp((v) => !v)} aria-label={afficherMdp ? "Masquer les mots de passe" : "Afficher les mots de passe"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground">{afficherMdp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
          {msg && <p role="alert" className="text-sm font-semibold text-destructive">{msg}</p>}
          <Button type="submit" disabled={busy || !backendConfigured} className="w-full bg-accent text-accent-foreground">
            {busy ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
          </Button>
        </form>
      ) : (
        <form onSubmit={demanderCode} className="container max-w-md space-y-4 py-12">
          <p className="text-sm text-muted-foreground">Saisissez votre nom d’utilisateur. Le code sera envoyé à l’adresse e-mail associée à votre compte.</p>
          <div className="space-y-1">
            <label htmlFor="recovery-username" className="text-sm font-medium">Nom d’utilisateur</label>
            <Input id="recovery-username" type="text" required autoComplete="username" value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder="Votre nom d’utilisateur" />
          </div>
          {msg && <p role="alert" className="text-sm font-semibold text-destructive">{msg}</p>}
          <Button type="submit" disabled={busy || !backendConfigured} className="w-full">
            {busy ? "Envoi en cours…" : "Recevoir un code de récupération"}
          </Button>
          <div className="text-center text-sm"><Link to={params.get("source") === "bureau" ? "/bureau/connexion" : "/connexion"} className="text-primary underline">Retour à la connexion</Link></div>
        </form>
      )}
    </AuthAwareLayout>
  );
}
