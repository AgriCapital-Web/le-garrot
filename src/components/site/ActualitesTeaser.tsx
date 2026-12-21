import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Newspaper } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Article = { id: string; titre: string; slug: string; chapeau: string; categorie: string; image_couverture: string | null; image_alt: string; publie_le: string };
export function ActualitesTeaser() {
  const q = useQuery({ queryKey: ["actualites-accueil"], queryFn: async () => {
    const { data, error } = await supabase.from("actualites").select("id,titre,slug,chapeau,categorie,image_couverture,image_alt,publie_le").eq("statut", "publie").not("publie_le", "is", null).lte("publie_le", new Date().toISOString()).order("publie_le", { ascending: false }).limit(3);
    if (error) throw error; return (data ?? []) as unknown as Article[];
  }, staleTime: 60000 });
  if (!q.data?.length) return null;
  return <section className="bg-white py-16 sm:py-20"><div className="container"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">La vie de la mutuelle</p><h2 className="mt-3 text-3xl font-extrabold text-[#10275a] sm:text-4xl">À la une de LE GARROT</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">Retrouvez les annonces, les actions et les informations qui rythment la vie de notre communauté.</p></div><Link to="/actualites" className="inline-flex items-center gap-2 text-sm font-bold text-[#10275a] hover:text-orange-600">Toutes les actualités <ArrowRight className="h-4 w-4" /></Link></div><div className="mt-9 grid gap-5 md:grid-cols-3">{q.data.map((a) => <article key={a.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:shadow-xl"><Link to={"/actualites/" + a.slug}>{a.image_couverture ? <img src={a.image_couverture} alt={a.image_alt} className="h-48 w-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" /> : <div className="grid h-48 place-items-center bg-[#10275a] text-white"><Newspaper className="h-10 w-10 opacity-60" /></div>}<div className="p-5"><p className="text-xs font-bold uppercase tracking-wider text-orange-600">{a.categorie}</p><h3 className="mt-2 line-clamp-2 text-lg font-extrabold leading-snug text-[#10275a]">{a.titre}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{a.chapeau}</p><p className="mt-4 inline-flex items-center gap-2 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{new Date(a.publie_le).toLocaleDateString("fr-FR")}</p></div></Link></article>)}</div></div></section>;
}
