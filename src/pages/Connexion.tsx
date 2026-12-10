import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth";

export default function Connexion() {
  const { user } = useAuth(); const [sp] = useSearchParams();
  const suite = (sp.get("suite") ?? "/espace").startsWith("/") ? sp.get("suite") ?? "/espace" : "/espace";
  const [mode, setMode] = useState<"in" | "up">("in"); const [email, setEmail] = useState(""); const [mdp, setMdp] = useState(""); const [msg, setMsg] = useState("");
  if (user) return <Navigate to={suite} replace />;
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    const r = mode === "in" ? await supabase.auth.signInWithPassword({ email, password: mdp }) : await supabase.auth.signUp({ email, password: mdp, options: { emailRedirectTo: window.location.origin + suite } });
    if (r.error) setMsg(r.error.message); else if (mode === "up" && !r.data.session) setMsg("Vérifiez votre e-mail pour confirmer votre compte.");
  };
  return (
    <SiteLayout><PageTitre titre={mode === "in" ? "Connexion" : "Créer un compte"} sous="Accédez à votre Espace Membre." />
      <form onSubmit={envoyer} className="container max-w-md space-y-3 py-12">
        <Button type="button" variant="outline" className="w-full" onClick={() => lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })}>Continuer avec Google</Button>
        <Input type="email" required placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input type="password" required minLength={6} placeholder="Mot de passe" value={mdp} onChange={(e) => setMdp(e.target.value)} />
        {msg && <p className="text-sm font-semibold">{msg}</p>}
        <Button type="submit" className="w-full bg-accent text-accent-foreground">{mode === "in" ? "Se connecter" : "Créer mon compte"}</Button>
        <button type="button" className="w-full text-sm underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Pas de compte ? Inscrivez-vous" : "Déjà inscrit ? Connectez-vous"}</button>
      </form></SiteLayout>);
}
