import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Newspaper, Search, Send, Sparkles, Pause, Play, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Logo } from "@/components/site/Logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { neon } from "@/integrations/neon/client";

type Bloc = { type: "paragraph" | "heading" | "quote" | "list" | "image" | "video"; text?: string; items?: string[]; src?: string; alt?: string };
type Article = { media_diaporama?: { type: "image" | "video"; src: string; alt?: string }[] | null; id: string; titre: string; slug: string; chapeau: string; categorie: string; contenu: Bloc[]; image_couverture: string | null; image_alt: string; auteur: string; publie_le: string; temps_lecture: number; a_la_une: boolean };
const table = () => neon.from("actualites");
const familles = ["Toutes", "Vie de la mutuelle", "Communiqués", "Actions et événements", "Solidarité et assistance", "Conseils pratiques", "Partenariats", "Éducation et prévention"];
function dateFr(value: string) { return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }
function normaliserTexte(value?: string) { return (value ?? "").replace(/\\r\\n|\\n|\\r/g, "\n").replace(/\r\n?/g, "\n"); }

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
  if (bloc.type === "heading") return <Reveal delay={index * 35}><h2 className="mt-9 text-2xl font-extrabold leading-tight text-[#10275a] sm:text-3xl">{normaliserTexte(bloc.text)}</h2></Reveal>;
  if (bloc.type === "quote") return <Reveal><blockquote className="my-7 rounded-r-2xl border-l-4 border-orange-500 bg-[#f3f6fb] px-6 py-6 text-lg font-semibold leading-8 text-[#10275a] sm:px-8">{normaliserTexte(bloc.text)}</blockquote></Reveal>;
  if (bloc.type === "list") return <ul className="my-7 list-disc space-y-3 pl-6 text-base leading-8 text-slate-700">{(bloc.items ?? []).map((x, i) => <li key={i}>{normaliserTexte(x)}</li>)}</ul>;
  if (bloc.type === "image" && bloc.src) return <Reveal><figure className="my-7 overflow-hidden rounded-2xl"><img src={bloc.src} alt={bloc.alt || ""} className="max-h-[720px] w-full rounded-2xl object-cover shadow-xl transition-transform duration-[1600ms] hover:scale-[1.035]" loading="lazy" /><figcaption className="mt-3 text-center text-sm text-slate-500">{normaliserTexte(bloc.alt)}</figcaption></figure></Reveal>;
  if (bloc.type === "video" && bloc.src) return <Reveal><figure className="my-7 overflow-hidden rounded-2xl bg-[#071735] shadow-xl"><video src={bloc.src} controls playsInline preload="metadata" className="max-h-[760px] w-full" aria-label={bloc.alt || "Vidéo LE GARROT"} /><figcaption className="px-4 py-3 text-sm text-slate-300">{normaliserTexte(bloc.alt)}</figcaption></figure></Reveal>;
  return <p className="my-6 whitespace-pre-line text-justify [hyphens:auto] break-words text-base leading-8 text-slate-700 sm:text-lg sm:leading-9">{normaliserTexte(bloc.text)}</p>;
}

const JournalHeader = () => (<div className="relative z-50 flex min-h-[68px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xl sm:px-8"><Link to="/" className="flex items-center gap-3 text-sm font-extrabold tracking-tight text-[#10275a]"><Logo className="h-10 sm:h-11"/></Link><nav className="flex items-center gap-3 text-xs font-semibold sm:gap-6 sm:text-sm"><Link to="/" className="text-slate-500 transition hover:text-[#10275a]">Accueil</Link><Link to="/login" className="text-slate-500 transition hover:text-[#10275a]">Espace membre</Link><Link to="/join" className="rounded-full bg-orange-500 px-4 py-2.5 text-white transition hover:bg-orange-600">Adhérer</Link></nav></div>);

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

function ArticleMediaSequence({ cover, alt, media = [] }: { cover: string | null; alt: string; media?: { type: "image" | "video"; src: string; alt?: string }[] }) {
  const slides = useMemo(() => [
    ...(cover ? [{ type: cover.startsWith("data:video/") ? "video" as const : "image" as const, src: cover, alt }] : []),
    ...media.filter(item => item?.src && (item.type === "image" || item.type === "video")),
  ], [cover, alt, media]);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setIndex(current => (current + 1) % slides.length), index === 0 ? 5000 : 6000);
    return () => window.clearTimeout(timer);
  }, [index, slides.length]);
  if (!slides.length) return <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_70%_25%,#31558d,transparent_40%),linear-gradient(130deg,#071735,#10275a)]" />;
  const current = slides[index % slides.length];
  return <div key={current.src} className="absolute inset-0 -z-20 overflow-hidden bg-[#071735]">
    {current.type === "video" ? <video src={current.src} autoPlay muted loop playsInline className="h-full w-full object-cover article-media-motion" aria-label={current.alt || "Vidéo de LE GARROT"} /> : <img src={current.src} alt={current.alt || alt || ""} className="h-full w-full object-cover article-media-motion" />}
  </div>;
}

type GalleryMedia = { type: "image" | "video"; src: string; alt?: string };
function ArticleGallery({ cover, coverAlt, media }: { cover: string | null; coverAlt: string; media: GalleryMedia[] }) {
  const slides = [{ type: "image" as const, src: cover || "", alt: coverAlt }, ...media].filter((item) => item.src);
  const [index, setIndex] = useState(0);
  useEffect(() => { setIndex(0); }, [cover, media.length]);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % slides.length), 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);
  if (!slides.length) return null;
  const current = slides[index] ?? slides[0];
  const change = (step: number) => setIndex((value) => (value + step + slides.length) % slides.length);
  return <section className="bg-[#071735] py-7 sm:py-9" aria-label="Diaporama de l’actualité">
    <div className="container max-w-6xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-300">En images</p>
        <p className="text-xs font-semibold tabular-nums text-white/65">{index + 1} / {slides.length}</p>
      </div>
      <figure className="relative overflow-hidden rounded-2xl border border-white/10 bg-black">
        {current.type === "video"
          ? <video key={current.src} src={current.src} controls autoPlay muted playsInline preload="metadata" className="h-[min(68vh,680px)] w-full object-contain" aria-label={current.alt || "Vidéo LE GARROT"} />
          : <img key={current.src} src={current.src} alt={current.alt || "Photographie LE GARROT"} className="article-media-motion h-[min(68vh,680px)] w-full object-contain" loading="lazy" />}
        {slides.length > 1 && <>
          <button type="button" onClick={() => change(-1)} aria-label="Image précédente" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-[#071735]/75 text-white backdrop-blur transition hover:bg-orange-500"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => change(1)} aria-label="Image suivante" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-[#071735]/75 text-white backdrop-blur transition hover:bg-orange-500"><ChevronRight className="h-5 w-5" /></button>
        </>}
      </figure>
      {current.alt && <figcaption className="mt-3 text-center text-xs text-white/70">{current.alt}</figcaption>}
      {slides.length > 1 && <div className="mt-3 flex justify-center gap-1.5" aria-label="Choisir une image">{slides.map((slide, i) => <button key={slide.src + i} type="button" onClick={() => setIndex(i)} aria-label={`Afficher l’image ${i + 1}`} aria-current={i === index ? "true" : undefined} className={`h-1.5 rounded-full transition-all ${i === index ? "w-7 bg-orange-400" : "w-1.5 bg-white/35 hover:bg-white/70"}`} />)}</div>}
    </div>
  </section>;
}

export default function Actualites() {
  const { slug } = useParams();
  const [categorie, setCategorie] = useState("Toutes");
  const [recherche, setRecherche] = useState("");
  const [diapoIndex, setDiapoIndex] = useState(0);
  const [diapoLecture, setDiapoLecture] = useState(true);
  const q = useQuery({ queryKey: ["actualites-publiques"], queryFn: async () => {
    const { data, error } = await table().select("id,titre,slug,chapeau,categorie,contenu,image_couverture,image_alt,media_diaporama,auteur,publie_le,temps_lecture,a_la_une").eq("statut", "publie").not("publie_le", "is", null).lte("publie_le", new Date().toISOString()).order("publie_le", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as Article[];
  }, staleTime: 60000 });
  const articles = useMemo(() => q.data ?? [], [q.data]);
  const article = slug ? articles.find((x) => x.slug === slug) : undefined;
  const visibles = useMemo(() => articles.filter((x) => (categorie === "Toutes" || x.categorie === categorie) && (x.titre + " " + x.chapeau + " " + x.categorie).toLowerCase().includes(recherche.toLowerCase())), [articles, categorie, recherche]);
  const une = articles.find(x => x.a_la_une) ?? articles[0];
  const diapoArticles = visibles.length ? visibles : articles;
  const diapo = diapoArticles[Math.min(diapoIndex, Math.max(0, diapoArticles.length - 1))] ?? une;
  useEffect(() => { setDiapoIndex(0); }, [categorie, recherche]);
  useEffect(() => {
    if (slug || !diapoLecture || diapoArticles.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setDiapoIndex(index => (index + 1) % diapoArticles.length), 7200);
    return () => window.clearInterval(timer);
  }, [slug, diapoLecture, diapoArticles.length, categorie, recherche]);
  if (slug && q.isLoading) return <SiteLayout chrome={false}>

<style>{`@keyframes heroZoom{from{transform:scale(1)}to{transform:scale(1.12)}}@keyframes slideIn{from{opacity:0;transform:translate3d(0,32px,0) scale(.985);filter:blur(7px)}to{opacity:1;transform:translate3d(0,0,0) scale(1);filter:blur(0)}}@keyframes diapoProgress{from{transform:scaleX(0)}to{transform:scaleX(1)}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}`}</style>
    <div className="relative z-50 flex min-h-[68px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xl sm:px-8"><Link to="/" className="flex items-center gap-3 text-sm font-extrabold tracking-tight text-[#10275a]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#10275a] text-lg text-white">G</span><span>LE GARROT <span className="block text-[9px] font-bold uppercase tracking-[.2em] text-orange-600">Le journal</span></span></Link><nav className="flex items-center gap-3 text-xs font-semibold sm:gap-6 sm:text-sm"><Link to="/" className="text-slate-500 transition hover:text-[#10275a]">Accueil</Link><Link to="/login" className="text-slate-500 transition hover:text-[#10275a]">Espace membre</Link><Link to="/join" className="rounded-full bg-orange-500 px-4 py-2.5 text-white transition hover:bg-orange-600">Adhérer</Link></nav></div><div className="container py-20 text-center text-slate-500">Chargement de l’actualité…</div></SiteLayout>;
  if (slug && q.isSuccess && !article) return <SiteLayout chrome={false}><JournalHeader/><div className="grid min-h-[65vh] place-items-center bg-[#071735] px-5 text-center text-white"><div><Newspaper className="mx-auto h-12 w-12 text-orange-400"/><h1 className="mt-5 text-3xl font-black">Actualité introuvable</h1><p className="mt-3 text-white/70">Cette publication n’est plus disponible ou n’existe pas.</p><Link to="/actualites" className="mt-6 inline-flex rounded-lg bg-orange-500 px-5 py-3 font-bold text-white">Voir toutes les actualités</Link></div></div></SiteLayout>;
  return <SiteLayout>
    {slug && article ? <>
      <section className="relative isolate min-h-[460px] overflow-hidden bg-[#10275a] text-white sm:min-h-[560px]">
        <ArticleMediaSequence cover={article.image_couverture} alt={article.image_alt} media={[]} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071735]/95 via-[#10275a]/80 to-[#10275a]/25"/>
        <div className="container flex min-h-[460px] items-end pb-12 pt-20 sm:min-h-[560px] sm:pb-16"><div className="max-w-4xl">
          <Link to="/actualites" className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 hover:text-white"><ArrowLeft className="h-4 w-4"/> Toutes les actualités</Link>
          <p className="mt-10 text-xs font-extrabold uppercase tracking-[.2em] text-orange-300">{article.categorie}</p>
          <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.05] sm:text-5xl md:text-6xl">{article.titre}</h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-white/85 sm:text-lg">{article.chapeau}</p>
          <div className="mt-7 flex flex-wrap gap-5 text-sm text-white/75"><span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4"/>{dateFr(article.publie_le)}</span><span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4"/>{article.temps_lecture} min de lecture</span></div>
        </div></div>
      </section>
      {(article.image_couverture || (article.media_diaporama ?? []).length > 0) && <ArticleGallery key={article.id} cover={article.image_couverture} coverAlt={article.image_alt} media={article.media_diaporama ?? []} />}
      <article lang="fr" className="container max-w-4xl py-8 sm:py-12">{!article.image_couverture && <div className="mb-10 rounded-2xl bg-[#f3f6fb] p-8 text-[#10275a]"><Newspaper className="h-9 w-9 text-orange-500"/></div>}{(article.contenu ?? []).map((b,i)=><BlocArticle key={i} bloc={b} index={i}/>)}<div className="mt-16 border-t border-slate-200 pt-7"><p className="text-sm font-semibold text-slate-500">Publié par {article.auteur || "LE GARROT"}</p><p className="mt-5 text-sm leading-7 text-slate-600">La vitrine et les services numériques sont accessibles depuis le <Link to="/" className="font-semibold text-[#10275a] underline underline-offset-4">site officiel legarrot.ci</Link>. Les membres se connectent à leur espace avec leurs accès personnels. L’équipe du Bureau Exécutif retrouve son espace sécurisé à partir de la <Link to="/be/login" className="font-semibold text-[#10275a] underline underline-offset-4">page de connexion dédiée</Link>.</p><p className="mt-4 text-xs font-semibold uppercase tracking-[.12em] text-slate-400">Une réalisation numérique signée <span className="font-extrabold text-[#10275a]">InovDigit_<span className="bg-gradient-to-r from-orange-500 to-amber-400 bg-clip-text text-transparent">Studio</span></span></p><Link to="/actualites" className="mt-5 inline-flex items-center gap-2 font-bold text-orange-600">Toutes les actualités <ArrowRight className="h-4 w-4"/></Link></div></article>
      <Newsletter/>
    </> : <>
      <section className="relative isolate min-h-[min(82vh,850px)] overflow-hidden bg-[#071735] text-white sm:min-h-[min(88vh,900px)]">
        {diapo && <ArticleMediaSequence cover={diapo.image_couverture} alt={diapo.image_alt} media={[...(diapo.media_diaporama ?? []), ...(diapo.contenu ?? []).filter(b => b.type === "video" && b.src).map(b => ({ type: "video" as const, src: b.src!, alt: b.alt }))]} />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06142e]/95 via-[#10275a]/70 to-[#10275a]/15"/><div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#06142e]/75 via-transparent to-[#06142e]/20"/>
        <div className="container flex min-h-[min(82vh,850px)] items-end pb-16 pt-20 sm:min-h-[min(88vh,900px)] sm:pb-24"><div key={diapo?.id || "empty"} className="max-w-5xl animate-[slideIn_900ms_cubic-bezier(.2,.8,.2,1)_both]">
          <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.22em] text-orange-300"><span className="h-2 w-2 animate-pulse rounded-full bg-orange-400"/>Le journal vivant de LE GARROT</p>
          <p className="mt-8 text-xs font-bold uppercase tracking-[.2em] text-white/70">{diapo?.categorie || "Actualités"} · {diapo ? dateFr(diapo.publie_le) : ""}</p>
          <h1 className="mt-4 max-w-5xl text-balance text-4xl font-black leading-[.98] tracking-tight drop-shadow-2xl sm:text-6xl md:text-7xl">{diapo?.titre || "La vie de LE GARROT."}</h1>
          <p className="mt-6 max-w-3xl text-base leading-8 text-white/85 drop-shadow sm:text-xl">{diapo?.chapeau || "Les actualités, les actions et les informations de la mutuelle."}</p>
          {diapo && <Link to={"/actualites/"+diapo.slug} className="mt-8 inline-flex h-12 items-center gap-3 rounded-lg bg-orange-500 px-6 font-bold text-white shadow-xl shadow-black/20 transition hover:-translate-y-1 hover:bg-orange-600">Lire cette actualité <ArrowRight className="h-4 w-4"/></Link>}
        </div></div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><div key={diapoIndex} className="h-full origin-left bg-orange-400" style={{animation:diapoLecture && diapoArticles.length>1 ? "diapoProgress 7.2s linear both" : "none",width:diapoLecture ? "100%" : "0%"}}/></div>
        <div className="absolute bottom-7 right-5 flex items-center gap-2 sm:right-10"><span className="mr-2 text-xs font-bold tabular-nums text-white/80">{String(Math.min(diapoIndex+1,diapoArticles.length)).padStart(2,"0")} / {String(diapoArticles.length).padStart(2,"0")}</span><button aria-label="Actualité précédente" onClick={()=>setDiapoIndex(i=>(i-1+diapoArticles.length)%diapoArticles.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-black/20 backdrop-blur transition hover:bg-white/20"><ChevronLeft className="h-5 w-5"/></button><button aria-label={diapoLecture ? "Mettre le diaporama en pause" : "Lire le diaporama"} onClick={()=>setDiapoLecture(v=>!v)} className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-black/20 backdrop-blur transition hover:bg-white/20">{diapoLecture?<Pause className="h-4 w-4"/>:<Play className="h-4 w-4"/>}</button><button aria-label="Actualité suivante" onClick={()=>setDiapoIndex(i=>(i+1)%diapoArticles.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-black/20 backdrop-blur transition hover:bg-white/20"><ChevronRight className="h-5 w-5"/></button></div>
      </section>
      <section className="container py-12 sm:py-16">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">Le fil de la mutuelle</p><h2 className="mt-3 text-3xl font-extrabold text-[#10275a] sm:text-4xl">À suivre en ce moment</h2><p className="mt-3 max-w-2xl leading-7 text-slate-600">Des informations présentées clairement, avec des images et des récits qui donnent à voir la vie de la mutuelle.</p></div><div className="relative w-full md:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><Input value={recherche} onChange={e=>setRecherche(e.target.value)} placeholder="Rechercher une actualité" className="h-11 border-slate-300 bg-white pl-9"/></div></div>
        <div className="mt-7 flex gap-2 overflow-x-auto pb-3">{familles.map(f=><button key={f} onClick={()=>setCategorie(f)} className={"shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition "+(categorie===f?"border-[#10275a] bg-[#10275a] text-white":"border-slate-200 bg-white text-slate-600 hover:border-orange-400 hover:text-[#10275a]")}>{f}</button>)}</div>
        {q.isLoading ? <p className="py-16 text-center text-slate-500">Chargement des actualités…</p> : q.isError ? <p className="py-16 text-center text-red-700">Les actualités ne sont pas disponibles pour le moment.</p> : visibles.length===0 ? <div className="py-16 text-center"><Newspaper className="mx-auto h-10 w-10 text-slate-300"/><p className="mt-3 font-semibold text-slate-600">Aucune publication pour cette recherche.</p></div> :
          <div className="mt-7 grid gap-7 md:grid-cols-2">{visibles.map((x,i)=><Reveal key={x.id} delay={Math.min(i%3,2)*90}><article className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_45px_-25px_rgba(16,39,90,.35)] transition duration-700 hover:-translate-y-2 hover:shadow-[0_28px_65px_-25px_rgba(16,39,90,.45)]">
            <Link to={"/actualites/"+x.slug} className="relative block min-h-[250px] overflow-hidden bg-[#10275a]">{x.image_couverture ? <img src={x.image_couverture} alt={x.image_alt||""} className="absolute inset-0 h-full w-full object-cover transition duration-[1800ms] ease-out group-hover:scale-[1.13] motion-safe:animate-[heroZoom_28s_ease-in-out_infinite_alternate]" loading="lazy"/> : <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_70%_25%,#31558d,transparent_40%),linear-gradient(130deg,#071735,#10275a)]"><Newspaper className="h-14 w-14 text-orange-300/80"/></div>}<div className="absolute inset-0 bg-gradient-to-t from-[#071735]/55 via-transparent to-transparent"/><span className="absolute bottom-5 left-5 rounded-full bg-orange-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">{x.categorie}</span></Link>
            <div className="flex flex-col justify-center p-6 sm:p-9"><div className="flex items-center gap-3 text-xs font-semibold text-slate-500"><span>{dateFr(x.publie_le)}</span><span className="h-1 w-1 rounded-full bg-orange-500"/><span>{x.temps_lecture} min de lecture</span></div><h3 className="mt-4 text-2xl font-extrabold leading-tight text-[#10275a] sm:text-3xl">{x.titre}</h3><p className="mt-4 line-clamp-4 leading-8 text-slate-600">{x.chapeau}</p><Link to={"/actualites/"+x.slug} className="mt-7 inline-flex items-center gap-2 font-bold text-orange-600 transition group-hover:gap-3">Lire le reportage <ArrowRight className="h-4 w-4"/></Link></div>
          </article></Reveal>)}</div>}
      </section>
      <Newsletter/>
    </>}
  </SiteLayout>;
}