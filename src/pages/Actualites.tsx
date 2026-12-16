import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Newspaper, Search, Send, Sparkles } from "lucide-react";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { neon } from "@/integrations/neon/client";

type Bloc = { type: "paragraph" | "heading" | "quote" | "list" | "image" | "video"; text?: string; items?: string[]; src?: string; alt?: string };
type Article = { id: string; titre: string; slug: string; chapeau: string; categorie: string; contenu: Bloc[]; image_couverture: string | null; image_alt: string; auteur: string; publie_le: string; temps_lecture: number; a_la_une: boolean };
const table = () => neon.from("actualites");
const familles = ["Toutes", "Vie de la mutuelle", "Communiqués", "Actions et événements", "Solidarité et assistance", "Conseils pratiques", "Partenariats", "Éducation et prévention"];
const fallbackImages = ["/1797287425961.png", "/1797287526727.png", "/1797287532997.png", "/1797287466519.png"];
function dateFr(value: string) { return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }

function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.unobserve(node); }
    }, { threshold: 0.12, rootMargin: "0px 0px -7% 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={className} style={{ opacity: visible ? 1 : 0, transform: visible ? "translate3d(0,0,0) scale(1)" : "translate3d(0,42px,0) scale(.975)", transition: `opacity .85s ease ${delay}ms, transform 1s cubic-bezier(.2,.75,.2,1) ${delay}ms` }}>{children}</div>;
}

function BlocArticle({ bloc, index }: { bloc: Bloc; index: number }) {
  if (bloc.type === "heading") return <Reveal delay={index * 35}><h2 className="mt-14 text-2xl font-extrabold leading-tight text-[#10275a] sm:text-3xl">{bloc.text}</h2></Reveal>;
  if (bloc.type === "quote") return <Reveal><blockquote className="my-10 rounded-r-2xl border-l-4 border-orange-500 bg-[#f3f6fb] px-6 py-6 text-lg font-semibold leading-8 text-[#10275a] sm:px-8">{bloc.text}</blockquote></Reveal>;
  if (bloc.type === "list") return <ul className="my-7 list-disc space-y-3 pl-6 text-base leading-8 text-slate-700">{(bloc.items ?? []).map((x, i) => <li key={i}>{x}</li>)}</ul>;
  if (bloc.type === "image" && bloc.src) return <Reveal><figure className="my-12 overflow-hidden rounded-2xl"><img src={bloc.src} alt={bloc.alt || ""} className="max-h-[720px] w-full rounded-2xl object-cover shadow-xl transition-transform duration-[1600ms] hover:scale-[1.035]" loading="lazy" /><figcaption className="mt-3 text-center text-sm text-slate-500">{bloc.alt}</figcaption></figure></Reveal>;
  if (bloc.type === "video" && bloc.src) return <Reveal><figure className="my-12 overflow-hidden rounded-2xl bg-[#071735] shadow-xl"><video src={bloc.src} controls playsInline preload="metadata" className="max-h-[760px] w-full" aria-label={bloc.alt || "Vidéo LE GARROT"} /><figcaption className="px-4 py-3 text-sm text-slate-300">{bloc.alt}</figcaption></figure></Reveal>;
  return <p className="my-6 whitespace-pre-line text-base leading-8 text-slate-700 sm:text-lg sm:leading-9">{bloc.text}</p>;
}

function Newsletter() {
  const [nom, setNom] = useState("");
  const [prenoms, setPrenoms] = useState("");
  const [email, setEmail] = useState("");
  const [unsubscribeUrl, setUnsubscribeUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const normalized = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("Saisissez une adresse e-mail valide.");
      if (!nom.trim() || !prenoms.trim()) throw new Error("Renseignez votre nom et vos prénoms.");
      const newsletterApi = neon as unknown as { rpc<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: { message: string } | null }> };
      const { data, error } = await newsletterApi.rpc<string>("inscrire_newsletter", { _nom: nom.trim(), _prenoms: prenoms.trim(), _email: normalized });
      if (error) throw error;
      const token = typeof data === "string" ? data : "";
      if (token) setUnsubscribeUrl(window.location.origin + "/api/newsletter-unsubscribe?token=" + encodeURIComponent(token));
      const prenomUsuel = prenoms.trim().split(/\s+/).filter(Boolean).pop() || prenoms.trim();
      setDone(true); setEmail(""); setMessage("Bonjour " + prenomUsuel + " " + nom.trim().toUpperCase() + ", votre inscription à la lettre de LE GARROT est confirmée.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Inscription impossible pour le moment."); }
    finally { setBusy(false); }
  };
  return <section className="relative isolate overflow-hidden bg-[#10275a] py-16 text-white sm:py-20">
    <div className="absolute -right-24 -top-32 -z-10 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
    <div className="absolute -bottom-40 -left-20 -z-10 h-96 w-96 rounded-full bg-blue-300/10 blur-3xl" />
    <div className="container grid gap-10 lg:grid-cols-[1fr_.85fr] lg:items-center">
      <div><p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.22em] text-orange-300"><Sparkles className="h-4 w-4"/> La lettre de LE GARROT</p><h2 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight sm:text-4xl">Les nouvelles de la mutuelle, directement dans votre boîte mail.</h2><p className="mt-4 max-w-xl leading-8 text-white/75">Recevez les actualités, les annonces et les informations utiles de la vie de LE GARROT.</p></div>
      <form onSubmit={submit} className="rounded-2xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-md sm:p-7">
        <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold text-white">Nom<Input required autoComplete="family-name" value={nom} onChange={e=>setNom(e.target.value)} placeholder="Votre nom" className="mt-2 h-12 border-white/20 bg-white text-slate-900"/></label><label className="block text-sm font-semibold text-white">Prénoms<Input required autoComplete="given-name" value={prenoms} onChange={e=>setPrenoms(e.target.value)} placeholder="Vos prénoms" className="mt-2 h-12 border-white/20 bg-white text-slate-900"/></label></div>
        <label htmlFor="newsletter-email" className="mb-2 mt-3 block text-sm font-semibold text-white">Votre adresse e-mail</label>
        <div className="flex flex-col gap-3 sm:flex-row"><Input id="newsletter-email" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nom@exemple.com" className="h-12 border-white/20 bg-white text-slate-900 placeholder:text-slate-400"/><Button type="submit" disabled={busy || done} className="h-12 shrink-0 bg-orange-500 px-5 font-bold text-white hover:bg-orange-600"><Send className="mr-2 h-4 w-4"/>{busy ? "Enregistrement…" : done ? "Inscrit" : "M’inscrire"}</Button></div>
        {message && <p role="status" className="mt-3 text-sm leading-6 text-white/90">{message}</p>}
        {unsubscribeUrl && <a href={unsubscribeUrl} className="mt-2 inline-block text-xs font-semibold text-orange-200 underline underline-offset-4">Se désinscrire de la lettre</a>}
        <p className="mt-3 text-xs leading-5 text-white/60">Votre adresse est utilisée uniquement pour les communications de LE GARROT. Vous pourrez demander votre désinscription à tout moment.</p>
      </form>
    </div>
  </section>;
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
  const une = articles.find(x => x.a_la_une && x.image_couverture) ?? articles.find(x => x.image_couverture);
  if (slug && q.isLoading) return <SiteLayout><div className="container py-20 text-center text-slate-500">Chargement de l’actualité…</div></SiteLayout>;
  if (slug && q.isSuccess && !article) return <SiteLayout><PageTitre titre="Actualité introuvable" sous="Cette publication n’est plus disponible ou n’existe pas."/><div className="container py-16 text-center"><Link to="/actualites" className="font-bold text-orange-600">Voir toutes les actualités</Link></div></SiteLayout>;
  return <SiteLayout>
    {slug && article ? <>
      <section className="relative isolate min-h-[460px] overflow-hidden bg-[#10275a] text-white sm:min-h-[560px]">
        {article.image_couverture && <img src={article.image_couverture} alt="" className="absolute inset-0 -z-20 h-full w-full animate-[heroZoom_18s_ease-in-out_infinite_alternate] object-cover"/>}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071735]/95 via-[#10275a]/80 to-[#10275a]/25"/>
        <div className="container flex min-h-[460px] items-end pb-12 pt-20 sm:min-h-[560px] sm:pb-16"><div className="max-w-4xl">
          <Link to="/actualites" className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 hover:text-white"><ArrowLeft className="h-4 w-4"/> Toutes les actualités</Link>
          <p className="mt-10 text-xs font-extrabold uppercase tracking-[.2em] text-orange-300">{article.categorie}</p>
          <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.05] sm:text-5xl md:text-6xl">{article.titre}</h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-white/85 sm:text-lg">{article.chapeau}</p>
          <div className="mt-7 flex flex-wrap gap-5 text-sm text-white/75"><span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4"/>{dateFr(article.publie_le)}</span><span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4"/>{article.temps_lecture} min de lecture</span></div>
        </div></div>
      </section>
      <article className="container max-w-4xl py-10 sm:py-16">{!article.image_couverture && <div className="mb-10 rounded-2xl bg-[#f3f6fb] p-8 text-[#10275a]"><Newspaper className="h-9 w-9 text-orange-500"/></div>}{(article.contenu ?? []).map((b,i)=><BlocArticle key={i} bloc={b} index={i}/>)}<div className="mt-16 border-t border-slate-200 pt-7"><p className="text-sm font-semibold text-slate-500">Publié par {article.auteur || "LE GARROT"}</p><Link to="/actualites" className="mt-5 inline-flex items-center gap-2 font-bold text-orange-600">Toutes les actualités <ArrowRight className="h-4 w-4"/></Link></div></article>
      <Newsletter/>
    </> : <>
      <section className="relative isolate min-h-[560px] overflow-hidden bg-[#10275a] text-white sm:min-h-[660px]">
        <img src={une?.image_couverture || fallbackImages[0]} alt={une?.image_alt || "La vie de la Mutuelle LE GARROT"} className="absolute inset-0 -z-20 h-full w-full animate-[heroZoom_24s_ease-in-out_infinite_alternate] object-cover"/>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071735]/95 via-[#10275a]/75 to-[#10275a]/15"/>
        <div className="container flex min-h-[560px] items-end pb-14 pt-24 sm:min-h-[660px] sm:pb-20"><div className="max-w-4xl">
          <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.22em] text-orange-300"><span className="h-2 w-2 rounded-full bg-orange-400"/>{une ? "À la une · Le journal de la mutuelle" : "Le journal de la mutuelle"}</p>
          <h1 className="mt-6 max-w-4xl text-balance text-5xl font-extrabold leading-[.98] tracking-tight sm:text-6xl md:text-7xl">La vie de <span className="text-orange-300">LE GARROT.</span><br/>En images et en récits.</h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-white/85 sm:text-lg">Les actualités, les actions, les annonces et les histoires qui font vivre notre mutuelle.</p>
          {une && <Link to={"/actualites/"+une.slug} className="mt-8 inline-flex h-12 items-center gap-3 rounded-lg bg-orange-500 px-6 font-bold text-white transition hover:bg-orange-600">Découvrir le dossier à la une <ArrowRight className="h-4 w-4"/></Link>}
        </div></div>
        <div className="absolute bottom-5 right-6 hidden text-right text-[10px] font-bold uppercase tracking-[.25em] text-white/55 sm:block">Actualités · LE GARROT</div>
      </section>
      <section className="container py-12 sm:py-16">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">Le fil de la mutuelle</p><h2 className="mt-3 text-3xl font-extrabold text-[#10275a] sm:text-4xl">À suivre en ce moment</h2><p className="mt-3 max-w-2xl leading-7 text-slate-600">Des informations présentées clairement, avec des images et des récits qui donnent à voir la vie de la mutuelle.</p></div><div className="relative w-full md:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><Input value={recherche} onChange={e=>setRecherche(e.target.value)} placeholder="Rechercher une actualité" className="h-11 border-slate-300 bg-white pl-9"/></div></div>
        <div className="mt-7 flex gap-2 overflow-x-auto pb-3">{familles.map(f=><button key={f} onClick={()=>setCategorie(f)} className={"shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition "+(categorie===f?"border-[#10275a] bg-[#10275a] text-white":"border-slate-200 bg-white text-slate-600 hover:border-orange-400 hover:text-[#10275a]")}>{f}</button>)}</div>
        {q.isLoading ? <p className="py-16 text-center text-slate-500">Chargement des actualités…</p> : q.isError ? <p className="py-16 text-center text-red-700">Les actualités ne sont pas disponibles pour le moment.</p> : visibles.length===0 ? <div className="py-16 text-center"><Newspaper className="mx-auto h-10 w-10 text-slate-300"/><p className="mt-3 font-semibold text-slate-600">Aucune publication pour cette recherche.</p></div> :
          <div className="mt-7 space-y-7">{visibles.map((x,i)=><Reveal key={x.id} delay={Math.min(i%3,2)*90}><article className={"group grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-500 hover:-translate-y-1 hover:shadow-2xl "+(i===0?"md:grid-cols-[1.15fr_.85fr]":"md:grid-cols-[.8fr_1.2fr]")}>
            <Link to={"/actualites/"+x.slug} className={"relative block min-h-[250px] overflow-hidden bg-[#10275a] "+(i>0?"md:order-2":"")}><img src={x.image_couverture||fallbackImages[i%fallbackImages.length]} alt={x.image_alt||""} className="absolute inset-0 h-full w-full object-cover transition duration-[1800ms] ease-out group-hover:scale-[1.13] motion-safe:animate-[heroZoom_28s_ease-in-out_infinite_alternate]" loading="lazy"/><div className="absolute inset-0 bg-gradient-to-t from-[#071735]/55 via-transparent to-transparent"/><span className="absolute bottom-5 left-5 rounded-full bg-orange-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">{x.categorie}</span></Link>
            <div className="flex flex-col justify-center p-6 sm:p-9"><div className="flex items-center gap-3 text-xs font-semibold text-slate-500"><span>{dateFr(x.publie_le)}</span><span className="h-1 w-1 rounded-full bg-orange-500"/><span>{x.temps_lecture} min de lecture</span></div><h3 className="mt-4 text-2xl font-extrabold leading-tight text-[#10275a] sm:text-3xl">{x.titre}</h3><p className="mt-4 line-clamp-4 leading-8 text-slate-600">{x.chapeau}</p><Link to={"/actualites/"+x.slug} className="mt-7 inline-flex items-center gap-2 font-bold text-orange-600 transition group-hover:gap-3">Lire le reportage <ArrowRight className="h-4 w-4"/></Link></div>
          </article></Reveal>)}</div>}
      </section>
      <Newsletter/>
    </>}
  </SiteLayout>;
}
