import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Newspaper, Search } from "lucide-react";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { Input } from "@/components/ui/input";
import { neon } from "@/integrations/neon/client";

type Bloc = { type: "paragraph" | "heading" | "quote" | "list" | "image"; text?: string; items?: string[]; src?: string; alt?: string };
type Article = { id: string; titre: string; slug: string; chapeau: string; categorie: string; contenu: Bloc[]; image_couverture: string | null; image_alt: string; auteur: string; publie_le: string; temps_lecture: number; a_la_une: boolean };
const table = () => neon.from("actualites");
const familles = ["Toutes", "Vie de la mutuelle", "Communiqués", "Actions et événements", "Solidarité et assistance", "Conseils pratiques", "Partenariats", "Éducation et prévention"];

function dateFr(value: string) { return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }
function BlocArticle({ bloc }: { bloc: Bloc }) {
  if (bloc.type === "heading") return <h2 className="mt-8 text-xl sm:text-2xl font-extrabold leading-tight text-[#10275a] sm:text-3xl">{bloc.text}</h2>;
  if (bloc.type === "quote") return <blockquote className="my-8 border-l-4 border-orange-500 bg-orange-50 px-6 py-5 text-lg font-semibold leading-8 text-[#10275a]">{bloc.text}</blockquote>;
  if (bloc.type === "list") return <ul className="my-6 list-disc space-y-2 pl-6 text-base leading-8 text-slate-700">{(bloc.items ?? []).map((x, i) => <li key={i}>{x}</li>)}</ul>;
  if (bloc.type === "image" && bloc.src) return <figure className="my-8"><img src={bloc.src} alt={bloc.alt || ""} className="max-h-[560px] w-full rounded-2xl object-cover" loading="lazy" /><figcaption className="mt-2 text-center text-sm text-slate-500">{bloc.alt}</figcaption></figure>;
  return <p className="my-4 whitespace-pre-line text-sm leading-7 sm:text-base sm:leading-8 text-slate-700">{bloc.text}</p>;
}

export default function Actualites() {
  const { slug } = useParams();
  const [categorie, setCategorie] = useState("Toutes");
  const [recherche, setRecherche] = useState("");
  const q = useQuery({ queryKey: ["actualites-publiques"], queryFn: async () => {
    const { data, error } = await table().select("id,titre,slug,chapeau,categorie,contenu,image_couverture,image_alt,auteur,publie_le,temps_lecture,a_la_une").eq("statut", "publie").not("publie_le", "is", null).lte("publie_le", new Date().toISOString()).order("publie_le", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as Article[];
  }, staleTime: 60000 });
  const articles = useMemo(() => q.data ?? [], [q.data]);
  const article = slug ? articles.find((x) => x.slug === slug) : undefined;
  const visibles = useMemo(() => articles.filter((x) => (categorie === "Toutes" || x.categorie === categorie) && (x.titre + " " + x.chapeau + " " + x.categorie).toLowerCase().includes(recherche.toLowerCase())), [articles, categorie, recherche]);
  if (slug && q.isLoading) return <SiteLayout><div className="container py-20 text-center text-slate-500">Chargement de l’actualité…</div></SiteLayout>;
  if (slug && q.isSuccess && !article) return <SiteLayout><PageTitre titre="Actualité introuvable" sous="Cette publication n’est plus disponible ou n’existe pas." /><div className="container py-16 text-center"><Link to="/actualites" className="font-bold text-orange-600">Voir toutes les actualités</Link></div></SiteLayout>;
  return <SiteLayout>
    {slug && article ? <>
      <section className="bg-[#10275a] text-white"><div className="container py-8 sm:py-11"><Link to="/actualites" className="inline-flex items-center gap-2 text-sm font-semibold text-white/75 hover:text-white"><ArrowLeft className="h-4 w-4" /> Toutes les actualités</Link><div className="mt-8 max-w-4xl"><span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wider">{article.categorie}</span><h1 className="mt-5 text-balance text-3xl font-extrabold leading-tight sm:text-4xl md:text-5xl">{article.titre}</h1><p className="mt-5 max-w-3xl text-base leading-8 text-white/75">{article.chapeau}</p><div className="mt-6 flex flex-wrap gap-5 text-sm text-white/70"><span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" />{dateFr(article.publie_le)}</span><span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4" />{article.temps_lecture} min de lecture</span></div></div></div></section>
      <article className="container max-w-4xl py-8 sm:py-12">{article.image_couverture && <img src={article.image_couverture} alt={article.image_alt} className="mb-10 max-h-[520px] w-full rounded-3xl object-cover" />}{(article.contenu ?? []).map((b, i) => <BlocArticle key={i} bloc={b} />)}<div className="mt-12 border-t pt-6"><p className="text-sm font-semibold text-slate-500">Publié par {article.auteur || "LE GARROT"}</p></div></article>
    </> : <>
      <PageTitre titre="Actualités" sous="La vie de la mutuelle, ses actions, ses annonces et les informations utiles à ses membres." />
      <section className="container py-10 sm:py-14"><div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">Le journal de la mutuelle</p><h2 className="mt-2 text-2xl font-extrabold text-[#10275a] sm:text-3xl">Les dernières nouvelles</h2></div><div className="relative w-full md:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une actualité" className="pl-9" /></div></div>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2">{familles.map((f) => <button key={f} onClick={() => setCategorie(f)} className={"shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition " + (categorie === f ? "border-[#10275a] bg-[#10275a] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-orange-400")}>{f}</button>)}</div>
        {q.isLoading ? <p className="py-16 text-center text-slate-500">Chargement des actualités…</p> : q.isError ? <p className="py-16 text-center text-red-600">Les actualités ne sont pas disponibles pour le moment.</p> : visibles.length === 0 ? <div className="py-16 text-center"><Newspaper className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 font-semibold text-slate-600">Aucune publication pour cette recherche.</p></div> :
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visibles.map((x) => <article key={x.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl"><Link to={"/actualites/" + x.slug} className="block">{x.image_couverture ? <img src={x.image_couverture} alt={x.image_alt} className="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" /> : <div className="grid h-56 place-items-center bg-gradient-to-br from-[#10275a] to-[#244b87] text-white"><Newspaper className="h-12 w-12 opacity-70" /></div>}<div className="p-5 sm:p-6"><span className="text-xs font-bold uppercase tracking-wider text-orange-600">{x.categorie}</span><h3 className="mt-3 line-clamp-2 text-xl font-extrabold leading-snug text-[#10275a]">{x.titre}</h3><p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-600">{x.chapeau}</p><div className="mt-5 flex items-center justify-between text-xs text-slate-500"><span>{dateFr(x.publie_le)}</span><span className="inline-flex items-center gap-1 font-bold text-orange-600">Lire <ArrowRight className="h-3.5 w-3.5" /></span></div></div></Link></article>)}</div>}
      </section>
    </>}
  </SiteLayout>;
}
