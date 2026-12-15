import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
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

            {/* Public routes courtes */}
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

            {/* Espaces sécurisés : /team et /admin ouvrent le même tableau de bord. */}
            <Route path="/me" element={<Protege membre><Espace /></Protege>} />
            <Route path="/team" element={<Protege bureau><Gestion /></Protege>} />
            <Route path="/admin" element={<Protege bureau><Gestion /></Protege>} />

            {/* Vérification publique des cartes */}
            <Route path="/verify" element={<VerifyScan />} />
            <Route path="/verify/:memberId" element={<Verify />} />

            {/* Compatibilité des anciennes adresses */}
            <Route path="/piliers" element={<Navigate to="/services" replace />} />
            <Route path="/prestations" element={<Navigate to="/services" replace />} />
            <Route path="/notre-mutuelle" element={<Navigate to="/about" replace />} />
            <Route path="/fonctionnement" element={<Navigate to="/how" replace />} />
            <Route path="/simulateur" element={<Navigate to="/sim" replace />} />
            <Route path="/adhesion" element={<Navigate to="/join" replace />} />
            <Route path="/inscription-membre" element={<Navigate to="/signup" replace />} />
            <Route path="/connexion" element={<Navigate to="/login" replace />} />
            <Route path="/bureau/connexion" element={<Navigate to="/team/login" replace />} />
            <Route path="/reinitialiser-mot-de-passe" element={<Navigate to="/reset" replace />} />
            <Route path="/espace" element={<Navigate to="/me" replace />} />
            <Route path="/espace-membre" element={<Navigate to="/me" replace />} />
            <Route path="/gestion" element={<Navigate to="/team" replace />} />
            <Route path="/bureau" element={<Navigate to="/team" replace />} />
            <Route path="/verification/:memberId" element={<Navigate to="/verify/:memberId" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
