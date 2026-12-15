import { lazy, Suspense } from "react";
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
const Adhesion = lazy(() => import("./pages/Adhesion"));
const InscriptionMembre = lazy(() => import("./pages/InscriptionMembre"));
const Espace = lazy(() => import("./pages/app/Espace"));
const Gestion = lazy(() => import("./pages/app/Gestion"));
const GestionRoles = lazy(() => import("./pages/app/GestionRoles"));
const InvitationAdmin = lazy(() => import("./pages/app/InvitationAdmin"));
const Piliers = lazy(() => import("./pages/Piliers"));
const Simulateur = lazy(() => import("./pages/Simulateur"));
const Contact = lazy(() => import("./pages/Contact"));
const Connexion = lazy(() => import("./pages/Connexion"));
const ReinitialiserMotDePasse = lazy(() => import("./pages/ReinitialiserMotDePasse"));
const PublicInfo = lazy(() => import("./pages/PublicInfo"));
const Verify = lazy(() => import("./pages/Verify"));
const VerifyScan = lazy(() => import("./pages/VerifyScan"));

const queryClient = new QueryClient();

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
              <Route path="/team/login" element={<Connexion bureau />} />
              <Route path="/team/invitation" element={<InvitationAdmin />} />
              <Route path="/team/invitation/:id" element={<InvitationAdmin />} />
              <Route path="/accept-invitation" element={<InvitationAdmin />} />
              <Route path="/accept-invitation/:id" element={<InvitationAdmin />} />
              <Route path="/auth/accept-invitation" element={<InvitationAdmin />} />
              <Route path="/auth/accept-invitation/:id" element={<InvitationAdmin />} />
              <Route path="/reset" element={<ReinitialiserMotDePasse />} />

              <Route path="/me" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/adhesion" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/carences" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/prets" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/deces" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/paiements" element={<Protege membre><Espace /></Protege>} />
              <Route path="/me/notifications" element={<Protege membre><Espace /></Protege>} />
              <Route path="/team" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/adhesions" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/adherents" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/paiements" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/deces" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/prets" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/relances" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/notifications" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/comptes" element={<Protege bureau><Gestion /></Protege>} />
              <Route path="/team/roles" element={<Protege bureau><GestionRoles /></Protege>} />
              <Route path="/team/actualites" element={<Protege bureau permission="communication.manage"><GestionActualites /></Protege>} />
              <Route path="/admin" element={<LegacyRedirect to="/team" />} />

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
              <Route path="/bureau/connexion" element={<LegacyRedirect to="/team/login" />} />
              <Route path="/reinitialiser-mot-de-passe" element={<LegacyRedirect to="/reset" />} />
              <Route path="/espace" element={<LegacyRedirect to="/me" />} />
              <Route path="/espace-membre" element={<LegacyRedirect to="/me" />} />
              <Route path="/gestion" element={<LegacyRedirect to="/team" />} />
              <Route path="/bureau" element={<LegacyRedirect to="/team" />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
