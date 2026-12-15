import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthAwareLayout } from "@/components/app/AppLayout";
import { PageTitre } from "@/components/site/SiteLayout";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { useAuth } from "@/lib/auth";
export default function InscriptionMembre() {
  const { user, estBureau } = useAuth();
  const navigate = useNavigate();
  const [reference, setReference] = useState(() => new URLSearchParams(window.location.search).get("reference") ?? "");
  const [telephone, setTelephone] = useState(() => new URLSearchParams(window.location.search).get("telephone") ?? "");
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (estBureau) return <Navigate to="/team" replace />;
  const envoyer = async (event: React.FormEvent) => {
    event.preventDefault(); setMessage("");
    if (!backendConfigured) { setMessage("Le service d’adhésion est momentanément indisponible."); return; }
    if (!user && password.length < 8) { setMessage("Le mot de passe doit contenir au moins 8 caractères."); return; }
    if (!user && password !== confirmation) { setMessage("Les deux mots de passe ne correspondent pas."); return; }
    setBusy(true);
    try {
      if (!user) {
        const adresse = email.trim().toLowerCase();
        const inscription = await neon.auth.signUp({ email: adresse, password, options: { data: { name: nom.trim() } } });
        if (inscription.error) {
          const connexion = await neon.auth.signInWithPassword({ email: adresse, password });
          if (connexion.error) throw inscription.error;
        }
        let session = await neon.auth.getSession();
        if (!session.data.session) {
          const connexion = await neon.auth.signInWithPassword({ email: adresse, password });
          if (connexion.error) throw connexion.error;
          session = await neon.auth.getSession();
        }
        if (!session.data.session) throw new Error("La connexion au compte n’a pas pu être établie. Vérifiez votre e-mail de confirmation.");
      }
      const { error } = await neon.rpc("lier_compte_adhesion", { _numero: reference.trim(), _telephone: telephone.trim() });
      if (error) throw error;
      navigate("/me?welcome=1&numero=" + encodeURIComponent(reference.trim().toUpperCase()) + "&telephone=" + encodeURIComponent(telephone.trim()) + "&secondaire=" + encodeURIComponent(new URLSearchParams(window.location.search).get("secondaire") ?? ""), { replace: true });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Impossible de rattacher votre adhésion."); }
    finally { setBusy(false); }
  };
  return <AuthAwareLayout area={user ? "member" : "public"}>
    {user ? <div className="border-b bg-white px-6 py-6"><h1 className="text-2xl font-bold">Rattacher mon adhésion</h1></div> : <PageTitre titre="Créer mon espace adhérent" sous="Réservez cet accès aux personnes disposant déjà d’une référence d’adhésion." />}
    <form onSubmit={envoyer} className="container max-w-lg space-y-4 py-10">
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Votre référence d’adhésion et l’un des numéros enregistrés dans le dossier (WhatsApp ou secondaire) permettent de rattacher votre compte à votre fiche membre.</div>
      <label className="block space-y-1 text-sm font-medium">Référence d’adhésion<Input required value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex. GAR-00001" /></label>
      <label className="block space-y-1 text-sm font-medium">Téléphone WhatsApp ou secondaire<Input required value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+225..." /></label>
      {!user && <>
        <label className="block space-y-1 text-sm font-medium">Nom et prénoms<Input required value={nom} onChange={(e) => setNom(e.target.value)} /></label>
        <label className="block space-y-1 text-sm font-medium">Adresse e-mail<Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block space-y-1 text-sm font-medium">Mot de passe<Input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <label className="block space-y-1 text-sm font-medium">Confirmer le mot de passe<Input required type="password" minLength={8} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
      </>}
      {message && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{message}</p>}
      <Button type="submit" disabled={busy || !backendConfigured} className="w-full">{busy ? "Enregistrement…" : user ? "Rattacher mon adhésion" : "Créer mon espace adhérent"}</Button>
      {!user && <p className="text-center text-sm text-muted-foreground">Vous avez déjà un compte ? <Link to="/login" className="text-primary underline">Se connecter</Link></p>}
    </form>
  </AuthAwareLayout>;
}
