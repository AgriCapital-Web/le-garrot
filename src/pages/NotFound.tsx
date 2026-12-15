import { Link } from "react-router-dom";
import { ArrowLeft, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";

export default function NotFound() {
  return <SiteLayout>
    <section className="container flex min-h-[58vh] items-center justify-center py-16">
      <div className="max-w-lg text-center">
        <p className="text-sm font-bold uppercase tracking-[.18em] text-blue-700">Erreur 404</p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#10275a] sm:text-5xl">Cette page n’existe pas.</h1>
        <p className="mt-4 text-base leading-7 text-slate-600">L’adresse utilisée est peut-être incorrecte ou la page a été déplacée.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild className="bg-[#10275a] text-white hover:bg-[#193b7e]"><Link to="/"><Home className="mr-2 h-4 w-4" />Accueil</Link></Button>
          <Button type="button" variant="outline" onClick={() => window.history.back()}><ArrowLeft className="mr-2 h-4 w-4" />Page précédente</Button>
        </div>
      </div>
    </section>
  </SiteLayout>;
}
