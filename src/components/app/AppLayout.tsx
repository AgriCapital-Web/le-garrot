import { AnimatedGarrotLogo } from "@/components/app/AnimatedGarrotLogo";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, ChevronUp, ClipboardList, CreditCard, FileText, Home, LogOut, MoreHorizontal, Newspaper, MessageSquareText, MessageCircle, Settings, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { chargerPhotoProfilMembreCourant } from "@/lib/storage";

type Area = "member" | "bureau";
type Item = { label: string; href: string; icon: typeof Home; permission?: string };

export function AppLayout({ area, children }: { area: Area; children: ReactNode }) {
  const { user, roles, permissions, clearUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [profilOuvert, setProfilOuvert] = useState(false);
  const [profilMembre, setProfilMembre] = useState<{ nom: string; telephone: string; effectif: number; photo: string } | null>(null);
  const [profilBureau, setProfilBureau] = useState<{ nom: string; photo: string } | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const base = area === "bureau" ? "/be" : "/me";
  const items: Item[] = area === "bureau" ? [
    { label: "Vue d’ensemble", href: base, icon: Home, permission: "dashboard.view" },
    { label: "Actualités", href: "/be/actualites", icon: Newspaper, permission: "communication.manage" },
    { label: "Avis & contacts", href: "/be/avis", icon: MessageSquareText, permission: "feedback.view" },
    { label: "Garrot_Comm", href: "/be/garrot-comm", icon: MessageCircle },
    { label: "Adhésions", href: base + "/adhesions", icon: ClipboardList, permission: "adhesions.view" },
    { label: "Membres", href: base + "/adherents", icon: Users, permission: "members.view" },
    { label: "Paiements", href: base + "/paiements", icon: CreditCard, permission: "payments.view" },
    { label: "Dossiers décès", href: base + "/deces", icon: FileText, permission: "deaths.view" },
    { label: "Prêts", href: base + "/prets", icon: CreditCard, permission: "loans.view" },
    { label: "Relances", href: base + "/relances", icon: Bell, permission: "contributions.manage" },
    { label: "Notifications", href: base + "/notifications", icon: Bell, permission: "communication.view" },
    { label: "Données & exports", href: base + "/donnees", icon: FileText, permission: "reports.export" },
    { label: "Comptes et accès", href: base + "/comptes", icon: Settings, permission: "users.view" },
  ] : [
    { label: "Mon espace", href: base, icon: Home },
    { label: "Mon adhésion", href: base + "/adhesion", icon: ClipboardList },
    { label: "Carences et reconstitutions", href: base + "/carences", icon: ClipboardList },
    { label: "Prêts", href: base + "/prets", icon: CreditCard },
    { label: "Déclarer un décès", href: base + "/deces", icon: FileText },
    { label: "Paiements", href: base + "/paiements", icon: CreditCard },
    { label: "Notifications", href: base + "/notifications", icon: Bell },
  ];
  useEffect(() => {
    if (area !== "member" || !user?.id) { setProfilMembre(null); return; }
    let actif = true;
    const chargerProfil = async () => {
      try {
        const { data, error } = await supabase.from("adhesions").select("id,nom,prenoms,telephone,effectif_total").eq("user_id", user.id).maybeSingle();
        if (error || !data || !actif) return;
        const nomComplet = [data.prenoms, data.nom].filter(Boolean).join(" ").trim();
        let photo = "";
        try { photo = await chargerPhotoProfilMembreCourant(); } catch { /* Le profil reste disponible sans photo. */ }
        if (actif) setProfilMembre({ nom: nomComplet || "Membre LE GARROT", telephone: data.telephone || "", effectif: Number(data.effectif_total || 0), photo });
      } catch { /* Le profil compact reste accessible même si le service photo est indisponible. */ }
    };
    const actualiser = () => { void chargerProfil(); };
    void chargerProfil();
    window.addEventListener("garrot-profile-updated", actualiser);
    return () => { actif = false; window.removeEventListener("garrot-profile-updated", actualiser); };
  }, [area, user?.id]);

  useEffect(() => {
    if (area !== "bureau" || !user?.id) { setProfilBureau(null); return; }
    let actif = true;
    let objectUrl = "";
    const chargerProfilBureau = async () => {
      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      let nomComplet = String(metadata.full_name ?? metadata.name ?? user.name ?? "").trim();
      let photo = String(metadata.avatar_url ?? metadata.picture ?? metadata.image ?? "").trim();
      try {
        const profileClient = supabase as unknown as {
          from: (table: "user_profiles") => {
            select: (columns: string) => {
              eq: (column: string, value: string) => {
                maybeSingle: () => Promise<{ data: { first_name?: string | null; last_name?: string | null; avatar_url?: string | null } | null; error: { message: string } | null }>;
              };
            };
          };
        };
        const { data: profil, error } = await profileClient.from("user_profiles")
          .select("first_name,last_name,avatar_url").eq("user_id", user.id).maybeSingle();
        if (error) throw error;
        if (profil) {
          nomComplet = [profil.first_name, profil.last_name].filter(Boolean).join(" ").trim() || nomComplet;
          const avatar = String(profil.avatar_url || "").trim();
          if (avatar) {
            if (/^https?:\/\//i.test(avatar)) photo = avatar;
            else {
              const { data: blob, error: downloadError } = await supabase.storage.from("documents-prives").download(avatar);
              if (downloadError) throw downloadError;
              if (blob) { objectUrl = URL.createObjectURL(blob); photo = objectUrl; }
            }
          }
        }
      } catch (error) {
        console.error("Chargement du profil Bureau impossible", error);
      }
      if (actif) setProfilBureau({ nom: nomComplet || user.name || "Bureau Exécutif", photo });
      else if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    void chargerProfilBureau();
    return () => { actif = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [area, user?.id, user?.name, user?.user_metadata]);

  const changerPhotoBureau = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || area !== "bureau" || !user?.id) return;
    setPhotoError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Choisissez une image JPG, PNG ou WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("La photo ne doit pas dépasser 5 Mo.");
      return;
    }
    const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const key = `profils-bureau/${user.id}/${crypto.randomUUID()}.${extension}`;
    setPhotoBusy(true);
    try {
      const { error: uploadError } = await supabase.storage.from("documents-prives").upload(key, file, {
        contentType: file.type, cacheControl: "3600", upsert: false,
      });
      if (uploadError) throw uploadError;
      const profileClient = supabase as unknown as {
        from: (table: "user_profiles") => {
          update: (values: { avatar_url: string }) => {
            eq: (column: string, value: string) => Promise<{ error: { message: string } | null }>;
          };
        };
      };
      const { error: saveError } = await profileClient.from("user_profiles")
        .update({ avatar_url: key }).eq("user_id", user.id);
      if (saveError) {
        await supabase.storage.from("documents-prives").remove([key]);
        throw saveError;
      }
      const { data: blob, error: downloadError } = await supabase.storage.from("documents-prives").download(key);
      if (downloadError || !blob) throw downloadError || new Error("La photo enregistrée ne peut pas être affichée.");
      const preview = URL.createObjectURL(blob);
      setProfilBureau((current) => ({ nom: current?.nom || user.name || "Bureau Exécutif", photo: preview }));
      window.dispatchEvent(new CustomEvent("garrot-bureau-profile-updated"));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "La modification de la photo a échoué.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const visibleItems = items.filter((item) => (item.href !== "/be/comptes" || roles.includes("super_admin")) && (!item.permission || roles.includes("super_admin") || permissions.includes(item.permission)));
  const deconnecter = () => {
    const retour = area === "bureau" ? "/be/login" : "/login";
    // Fermer immédiatement l'accès dans l'interface, sans attendre le réseau.
    clearUser();
    setProfilOuvert(false);
    setMoreOpen(false);
    navigate(retour, { replace: true });
    // La révocation distante continue en arrière-plan ; elle ne bloque plus la navigation.
    void supabase.auth.signOut().catch(() => undefined);
  };
  const nom = user?.name || String(user?.user_metadata?.name ?? user?.user_metadata?.full_name ?? "").trim() || (area === "bureau" ? "Bureau Exécutif" : "Mon espace membre");
  const actif = (href: string) => location.pathname === href && !location.search && !location.hash;
  const quickItems = visibleItems.slice(0, 4);
  const extraItems = visibleItems.slice(4);

  return <div className="app-shell min-h-screen bg-slate-50 text-slate-900">
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-[68px] max-w-[1680px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link to={base} className="flex min-w-0 items-center gap-3" aria-label="Accueil LE GARROT">
          <AnimatedGarrotLogo className="h-12 w-12 shrink-0 rounded-xl bg-white object-contain" />
          <span className="min-w-0"><span className="block text-sm font-extrabold tracking-[.08em] text-[#10275a]">LE GARROT - v2.0</span><span className="block text-xs text-slate-500">{area === "bureau" ? "Bureau Exécutif" : <><span className="hidden sm:inline">Espace membre</span><span className="sm:hidden">Membre</span></>}</span></span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <Link to="/" className="hidden items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 sm:inline-flex"><ArrowLeft className="h-4 w-4" /> Vitrine</Link>
          <div className="relative">
            {area === "bureau" ? <>
              <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choisir une nouvelle photo de profil" onChange={changerPhotoBureau}/>
              <button type="button" onClick={() => photoInputRef.current?.click()} disabled={photoBusy} aria-label="Modifier la photo de profil" title="Modifier la photo de profil" className="group flex max-w-[44px] flex-col items-center gap-1 border-0 bg-transparent p-0 text-center disabled:cursor-wait sm:max-w-[180px]">
                <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100 ring-offset-2 transition group-hover:ring-2 group-hover:ring-[#10275a]">
                  {profilBureau?.photo ? <img src={profilBureau.photo} alt="Photo de profil" className="h-full w-full object-cover"/> : <span className="grid h-full w-full place-items-center bg-[#10275a] text-xs font-extrabold text-orange-300">{(profilBureau?.nom || nom).split(/\s+/).slice(0,2).map((part)=>part[0]||"").join("").toUpperCase()}</span>}
                  <span className="absolute inset-0 grid place-items-center bg-slate-950/55 text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
                    {photoBusy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"/> : <MoreHorizontal className="h-5 w-5"/>}
                  </span>
                </span>
                <span className="hidden max-w-[180px] truncate text-xs font-bold text-[#10275a] sm:block">{profilBureau?.nom || nom}</span>
              </button>
              {photoError && <p role="alert" className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-red-200 bg-white p-2 text-xs text-red-700 shadow-lg">{photoError}</p>}
            </> : <>
              <button type="button" onClick={() => setProfilOuvert((v) => !v)} aria-expanded={profilOuvert} aria-label="Afficher mon profil" className="flex max-w-[44px] flex-col items-center gap-1 border-0 bg-transparent p-0 text-center sm:max-w-[180px]">
                {profilMembre?.photo ? <img src={profilMembre.photo} alt="" className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover"/> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#10275a] text-xs font-extrabold text-orange-300">{(profilMembre?.nom || nom).split(/\s+/).slice(0,2).map((part)=>part[0]||"").join("").toUpperCase()}</span>}
                <span className="hidden max-w-[180px] truncate text-xs font-bold text-[#10275a] sm:block">{profilMembre?.nom || nom}</span>
              </button>
              {profilOuvert && <div className="absolute right-0 top-full z-50 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                <p className="font-bold text-[#10275a]">{profilMembre?.nom || nom}</p>
                <p className="mt-2 text-xs text-slate-500">Numéro principal</p><p className="text-sm font-semibold text-slate-800">{profilMembre?.telephone || "Non renseigné"}</p>
                <p className="mt-2 text-xs text-slate-500">Personnes inscrites au dossier</p><p className="text-sm font-semibold text-slate-800">{profilMembre?.effectif ?? "—"}</p><Link to="/me/adhesion" onClick={() => setProfilOuvert(false)} className="mt-3 inline-flex text-xs font-bold text-orange-600 hover:underline">Modifier mon profil</Link>
              </div>}
            </>}
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={() => void deconnecter()} aria-label="Déconnexion"><LogOut className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Déconnexion</span></Button>
        </div>
      </div>
    </header>

    <div className="mx-auto flex max-w-[1680px]">
      <aside className="sticky top-[68px] hidden h-[calc(100dvh-68px)] w-[248px] shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5 lg:flex">
        <p className="mb-4 truncate px-3 text-[11px] font-bold uppercase tracking-[.16em] text-slate-400">{nom}</p>
        <nav className="space-y-1" aria-label={area === "bureau" ? "Navigation du Bureau Exécutif" : "Navigation membre"}>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return <Link key={item.href} to={item.href} className={"flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors " + (actif(item.href) ? "bg-[#10275a] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-[#10275a]")}>
              <Icon className="h-[18px] w-[18px] shrink-0" /><span className="min-w-0">{item.label}</span>
            </Link>;
          })}
        </nav>
        <div className="mt-auto border-t border-slate-100 pt-4"><Link to="/" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-500 hover:bg-slate-100"><ArrowLeft className="h-4 w-4" /> Retour à la vitrine</Link></div>
      </aside>
      <main className="min-w-0 flex-1 pb-24 lg:pb-8">{children}</main>
    </div>

    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 shadow-[0_-8px_28px_rgba(15,23,42,.07)] backdrop-blur lg:hidden" aria-label="Navigation mobile">
      <div className="mx-auto grid max-w-xl items-center gap-1" style={{ gridTemplateColumns: `repeat(${quickItems.length + (extraItems.length ? 1 : 0)}, minmax(0, 1fr))` }}>
        {quickItems.map((item) => {
          const Icon = item.icon;
          return <Link key={item.href} to={item.href} onClick={() => setMoreOpen(false)} className={"flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold " + (actif(item.href) ? "text-[#10275a]" : "text-slate-500")}>
            <Icon className="h-5 w-5" /><span className="max-w-full truncate">{item.label}</span>
          </Link>;
        })}
        {extraItems.length > 0 && <button type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} className={"flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold " + (moreOpen ? "text-[#10275a]" : "text-slate-500")}>
          {moreOpen ? <ChevronUp className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}<span>Modules</span>
        </button>}
      </div>
    </nav>
    {moreOpen && extraItems.length > 0 && <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 max-h-[min(60dvh,28rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl lg:hidden">
      <div className="mb-2 flex items-center justify-between px-2"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Tous les modules</p><button type="button" onClick={() => setMoreOpen(false)} aria-label="Fermer"><X className="h-4 w-4 text-slate-500" /></button></div>
      <div className="grid grid-cols-2 gap-2">{extraItems.map((item) => { const Icon = item.icon; return <Link key={item.href} to={item.href} onClick={() => setMoreOpen(false)} className={"flex items-center gap-2 rounded-xl p-3 text-sm font-semibold " + (actif(item.href) ? "bg-blue-50 text-[#10275a]" : "bg-slate-50 text-slate-700")}><Icon className="h-4 w-4 shrink-0" />{item.label}</Link>; })}</div>
    </div>}
  </div>;
}

export function MemberAppLayout({ children }: { children: ReactNode }) { return <AppLayout area="member">{children}</AppLayout>; }
export function BureauAppLayout({ children }: { children: ReactNode }) { return <AppLayout area="bureau">{children}</AppLayout>; }
export function AppEntryLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-[100svh] bg-slate-50 text-slate-900">
    <main className="min-w-0 min-h-[100svh]">{children}</main>
  </div>;
}

export function AuthAwareLayout({ area, children }: { area: Area | "public"; children: ReactNode }) {
  if (area === "public") return <AppEntryLayout>{children}</AppEntryLayout>;
  return <AppLayout area={area}>{children}</AppLayout>;
}
