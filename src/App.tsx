import { lazy, Suspense, useEffect } from "react";
import { estChampNomPrenom, nomPrenomSansAccent } from "@/lib/form-format";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { AuthProvider, Protege } from "@/lib/auth";
import NotFound from "./pages/NotFound";
import ScrollToTop from "./components/ScrollToTop";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";

const Index = lazy(() => import("./pages/Index"));
const Actualites = lazy(() => import("./pages/Actualites"));
const GestionActualites = lazy(() => import("./pages/app/GestionActualites"));
const AvisVisiteurs = lazy(() => import("./pages/app/AvisVisiteurs"));
const GarrotComm = lazy(() => import("./pages/app/GarrotComm"));
const Adhesion = lazy(() => import("./pages/Adhesion"));
const InscriptionMembre = lazy(() => import("./pages/InscriptionMembre"));
const Espace = lazy(() => import("./pages/app/Espace"));
const Gestion = lazy(() => import("./pages/app/Gestion"));
const GestionRoles = lazy(() => import("./pages/app/GestionRoles"));
const ProfilBureau = lazy(() => import("./pages/app/ProfilBureau"));
const Piliers = lazy(() => import("./pages/Piliers"));
const Simulateur = lazy(() => import("./pages/Simulateur"));
const Contact = lazy(() => import("./pages/Contact"));
const Connexion = lazy(() => import("./pages/Connexion"));
const ReinitialiserMotDePasse = lazy(() => import("./pages/ReinitialiserMotDePasse"));
const ActivationBureau = lazy(() => import("./pages/app/ActivationBureau"));
const PublicInfo = lazy(() => import("./pages/PublicInfo"));
const Verify = lazy(() => import("./pages/Verify"));
const VerifyScan = lazy(() => import("./pages/VerifyScan"));

const queryClient = new QueryClient();

/** Applique la normalisation à tous les formulaires, y compris les champs HTML natifs. */
function NormalisationGlobaleIdentite() {
  useEffect(() => {
    const normaliser = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
      if (target.disabled || target.readOnly || (target instanceof HTMLInputElement && !["text", "search", "tel"].includes(target.type))) return;
      if (event instanceof InputEvent && event.isComposing) return;

      const label = target.labels ? Array.from(target.labels).map((item) => item.textContent ?? "").join(" ") : "";
      const parentLabel = target.closest("label")?.textContent ?? "";
      const descriptors = [
        target.getAttribute("name") ?? "",
        target.id,
        target.getAttribute("autocomplete") ?? "",
        target.getAttribute("aria-label") ?? "",
        target.getAttribute("placeholder") ?? "",
        target.getAttribute("title") ?? "",
        label,
        parentLabel,
      ];
      if (!target.hasAttribute("data-name-normalize") && !estChampNomPrenom(descriptors)) return;

      const original = target.value;
      const normalized = nomPrenomSansAccent(original);
      if (normalized === original) return;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const cursor = start === null ? original.length : start;
      const valueSetter = target instanceof HTMLInputElement
        ? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
        : Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
      valueSetter?.call(target, normalized);
      if (start !== null && end !== null) {
        const nextCursor = nomPrenomSansAccent(original.slice(0, cursor)).length;
        const nextEnd = nomPrenomSansAccent(original.slice(0, end)).length;
        try { target.setSelectionRange(nextCursor, nextEnd); } catch { /* certains types de champs ne gèrent pas le curseur */ }
      }
      if (event.type === "compositionend" || event.type === "change") {
        target.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    document.addEventListener("input", normaliser, true);
    document.addEventListener("change", normaliser, true);
    document.addEventListener("compositionend", normaliser, true);
    return () => {
      document.removeEventListener("input", normaliser, true);
      document.removeEventListener("change", normaliser, true);
      document.removeEventListener("compositionend", normaliser, true);
    };
  }, []);
  return null;
}


function LegacyVerificationRedirect() {
  const { memberId = "" } = useParams();
  return <Navigate to={"/verify/" + encodeURIComponent(memberId)} replace />;
}

function LegacyRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search, hash: location.hash }} replace />;
}

function PageLoading() {
  return <div className="grid min-h-[55vh] place-items-center px-5" role="status" aria-live="polite">
    <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[#244b7d]" />
      Chargement de la page…
    </div>
  </div>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <NormalisationGlobaleIdentite />
        <AuthProvider>
          <PWAInstallPrompt />
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/actualites" element={<Actualites />} />
              <Route path="/actualites/:slug" element={<Actualites />} />
              <Route path="/services" element={<Piliers />} />
              <Route path="/about" element={<PublicInfo page="about" />} />
              <Route path="/how" element={<PublicInfo page="how" />} />
              <Route path="/faq" element={<PublicInfo page="faq" />} />
              <Route path="/sim" element={<Simulateur />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/join" element={<Adhesion />} />
              <Route path="/signup" element={<InscriptionMembre />} />
              <Route path="/login" element={<Connexion />} />
              <Route path="/be/login" element={<Connexion bureau />} />
              <Route path="/be/activation" element={<ActivationBureau />} />
              <Route path="/be/profil" element={<Protege bureau><ProfilBureau /></Protege>} />
              <Route path="/reset" element={<ReinitialiserMotDePasse />} />

              <Route path="/me" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/adhesion" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/carences" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/prets" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/deces" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/paiements" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/notifications" element={<Protege membre><Espace /></Protege>} />
              <Route path="/be" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/adhesions" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/adherents" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/paiements" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/deces" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/prets" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/relances" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/notifications" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/be/comptes" element={<Protege bureau permission="users.view"><GestionRoles /></Protege>} />
              <Route path="/be/roles" element={<Navigate to="/be/comptes" replace />} />
              <Route path="/be/donnees" element={<Protege bureau permission="reports.export"><Gestion /></Protege>} />
              <Route path="/be/actualites" element={<Protege bureau permission="communication.manage"><GestionActualites /></Protege>} />
              <Route path="/be/garrot-comm" element={<Protege bureau><GarrotComm /></Protege>} />
              <Route path="/c/:roomCode" element={<Protege bureau><GarrotComm /></Protege>} />
              <Route path="/be/avis" element={<Protege bureau permission="feedback.view"><AvisVisiteurs /></Protege>} />
              <Route path="/be/avis/tous" element={<Protege bureau permission="feedback.view"><AvisVisiteurs /></Protege>} />
              <Route path="/team" element={<LegacyRedirect to="/be" />} />
              <Route path="/team/login" element={<LegacyRedirect to="/be/login" />} />
              <Route path="/team/actualites" element={<LegacyRedirect to="/be/actualites" />} />
              <Route path="/team/adhesions" element={<LegacyRedirect to="/be/adhesions" />} />
              <Route path="/team/adherents" element={<LegacyRedirect to="/be/adherents" />} />
              <Route path="/team/paiements" element={<LegacyRedirect to="/be/paiements" />} />
              <Route path="/team/deces" element={<LegacyRedirect to="/be/deces" />} />
              <Route path="/team/prets" element={<LegacyRedirect to="/be/prets" />} />
              <Route path="/team/relances" element={<LegacyRedirect to="/be/relances" />} />
              <Route path="/team/notifications" element={<LegacyRedirect to="/be/notifications" />} />
              <Route path="/team/comptes" element={<LegacyRedirect to="/be/comptes" />} />
              <Route path="/team/roles" element={<LegacyRedirect to="/be/roles" />} />
              <Route path="/admin" element={<LegacyRedirect to="/be" />} />

              <Route path="/verify" element={<VerifyScan />} />
              <Route path="/verify/:memberId" element={<Verify />} />
              <Route path="/verification/:memberId" element={<LegacyVerificationRedirect />} />

              <Route path="/piliers" element={<LegacyRedirect to="/services" />} />
              <Route path="/prestations" element={<LegacyRedirect to="/services" />} />
              <Route path="/notre-mutuelle" element={<LegacyRedirect to="/about" />} />
              <Route path="/fonctionnement" element={<LegacyRedirect to="/how" />} />
              <Route path="/simulateur" element={<LegacyRedirect to="/sim" />} />
              <Route path="/adhesion" element={<LegacyRedirect to="/join" />} />
              <Route path="/inscription-membre" element={<LegacyRedirect to="/signup" />} />
              <Route path="/connexion" element={<LegacyRedirect to="/login" />} />
              <Route path="/bureau/connexion" element={<LegacyRedirect to="/be/login" />} />
              <Route path="/reinitialiser-mot-de-passe" element={<LegacyRedirect to="/reset" />} />
              <Route path="/espace" element={<LegacyRedirect to="/me" />} />
              <Route path="/espace-membre" element={<LegacyRedirect to="/me" />} />
              <Route path="/gestion" element={<LegacyRedirect to="/be" />} />
              <Route path="/bureau" element={<LegacyRedirect to="/be" />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
