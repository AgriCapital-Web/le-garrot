import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Adhesion from "./pages/Adhesion";
import Espace from "./pages/app/Espace";
import Gestion from "./pages/app/Gestion";
import Piliers from "./pages/Piliers";
import Simulateur from "./pages/Simulateur";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/piliers" element={<Piliers />} />
          <Route path="/simulateur" element={<Simulateur />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/adhesion" element={<Adhesion />} />
          <Route path="/espace" element={<Espace />} />
          <Route path="/gestion" element={<Gestion />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
