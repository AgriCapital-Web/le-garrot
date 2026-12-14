import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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
            <Route path="/piliers" element={<Piliers />} />
            <Route path="/prestations" element={<Piliers />} />
            <Route path="/notre-mutuelle" element={<PublicInfo page="about" />} />
            <Route path="/fonctionnement" element={<PublicInfo page="how" />} />
            <Route path="/faq" element={<PublicInfo page="faq" />} />
            <Route path="/verify" element={<VerifyScan />} />
            <Route path="/verify/:memberId" element={<Verify />} />
            <Route path="/verification/:memberId" element={<Verify />} />
            <Route path="/simulateur" element={<Simulateur />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/connexion" element={<Connexion />} />
            <Route path="/bureau/connexion" element={<Connexion bureau />} />
            <Route path="/reinitialiser-mot-de-passe" element={<ReinitialiserMotDePasse />} />
            <Route path="/adhesion" element={<Adhesion />} />
            <Route path="/inscription-membre" element={<InscriptionMembre />} />
            <Route path="/me" element={<Protege membre><Espace /></Protege>} />
            <Route path="/espace" element={<Protege membre><Espace /></Protege>} />
            <Route path="/espace-membre" element={<Protege membre><Espace /></Protege>} />
            <Route path="/admin" element={<Protege bureau><Gestion /></Protege>} />
            <Route path="/gestion" element={<Protege bureau><Gestion /></Protege>} />
            <Route path="/bureau" element={<Protege bureau><Gestion /></Protege>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
