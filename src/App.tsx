import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import Index from "./pages/Index";
import Adhesion from "./pages/Adhesion";
import InscriptionMembre from "./pages/InscriptionMembre";
import Espace from "./pages/app/Espace";
import Gestion from "./pages/app/Gestion";
import Piliers from "./pages/Piliers";
import Simulateur from "./pages/Simulateur";
import Contact from "./pages/Contact";
import Connexion from "./pages/Connexion";
import ReinitialiserMotDePasse from "./pages/ReinitialiserMotDePasse";
import { AuthProvider, Protege } from "@/lib/auth";
import NotFound from "./pages/NotFound";
import ScrollToTop from "./components/ScrollToTop";
import PublicInfo from "./pages/PublicInfo";
import Verify from "./pages/Verify";
import VerifyScan from "./pages/VerifyScan";

const queryClient = new QueryClient();

function LegacyVerificationRedirect() {\n  const { memberId = "" } = useParams();\n  return <Navigate to={"/verify/" + encodeURIComponent(memberId)} replace />;\n}\n\nfunction LegacyRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search, hash: location.hash }} replace />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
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
            <Route path="/reset" element={<ReinitialiserMotDePasse />} />

            <Route path="/me" element={<Protege membre><Espace /></Protege>} />
            <Route path="/team" element={<Protege bureau><Gestion /></Protege>} />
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
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
