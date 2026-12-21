import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { ActualitesTeaser } from "@/components/site/ActualitesTeaser";
import { QuestionnaireAvis } from "@/components/site/QuestionnaireAvis";
import { ArrowRight, ArrowUpRight, HeartHandshake, ShieldCheck, Users, GraduationCap, Gift, PartyPopper, Sun, Clock3, FileCheck2, HandHeart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";
import { FORMULES, formatFCFA } from "@/lib/mutuelle";

const heroSlides = [
  { image: "/1797287425961.png", alt: "Le siège de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797287466519.png", alt: "Un accueil au sein de la mutuelle" },
  { image: "/1797408175784.jpg", alt: "Des proches réunis autour de la solidarité" },
  { image: "/1797408204116.png", alt: "Les membres de la mutuelle réunis" },
  { image: "/1797377199433.jpg", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408175784.jpg", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408190436.jpg", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408204116.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408209930.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408214629.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408223969.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408228582.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408249772.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408275942.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408324672.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797408330004.png", alt: "La vie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797414042488.jpg", alt: "Photographie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797414047953.jpg", alt: "Photographie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797414054853.jpg", alt: "Photographie de la Mutuelle d’Assistance LE GARROT" },
  { image: "/1797414063009.jpg", alt: "Photographie de la Mutuelle d’Assistance LE GARROT" },
];

const prestations = [
  { icon: HeartHandshake, titre: "Assistance décès", texte: "Un dispositif d’assistance financière encadré par les règles de la mutuelle et lié à l’ancienneté du membre.", image: "/1797287526727.png", alt: "Des proches réunis pour soutenir une famille", lien: "/services" },
  { icon: GraduationCap, titre: "Prêt", texte: "Une possibilité de prêt destinée à accompagner les besoins des membres, selon les conditions et la validation de la mutuelle.", image: "/1797408190436.jpg", alt: "Un parent accompagne son enfant dans ses devoirs", lien: "/services" },
  { icon: Users, titre: "Vie communautaire", texte: "Des rencontres et des activités qui entretiennent les liens entre les membres et leurs familles.", image: "/1797287532997.png", alt: "Une réunion de membres de la mutuelle", lien: "/about" },
];

const tempsForts = [
  { icon: Gift, titre: "Arbre de Noël", texte: "Un rendez-vous dédié aux enfants des membres." },
  { icon: PartyPopper, titre: "Dîners et rencontres", texte: "Des occasions de se retrouver et de partager." },
  { icon: Sun, titre: "Sorties détente", texte: "Des moments de convivialité en famille." },
];

export default function Index() {
  const [heroIndex, setHeroIndex] = useState(0);
  const heroVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setHeroIndex((v) => (v + 1) % heroSlides.length), 3800);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;

    // Les navigateurs mobiles exigent un média explicitement muet pour l’autoplay.
    // Forcer les propriétés au niveau DOM : certains navigateurs ignorent
    // l'autoplay React tant que muted/defaultMuted ne sont pas définis avant play().
    video.muted = true;
    video.defaultMuted = true;
    video.autoplay = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");

    let retryFrame = 0;
    const startPlayback = () => {
      if (document.visibilityState !== "visible" || !video.isConnected) return;
      video.muted = true;
      video.defaultMuted = true;
      const attempt = video.play();
      if (attempt && typeof attempt.catch === "function") {
        void attempt.catch(() => {
          // Réessayer à la prochaine disponibilité réelle du média.
        });
      }
    };
    const resumeWhenVisible = () => {
      if (document.visibilityState === "visible") startPlayback();
    };
    const restartAtEnd = () => {
      if (document.visibilityState !== "visible") return;
      try { video.currentTime = 0; } catch { /* attendre les métadonnées */ }
      startPlayback();
    };
    const recoverPausedPlayback = () => {
      if (document.visibilityState !== "visible" || video.ended) return;
      if (video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
        window.cancelAnimationFrame(retryFrame);
        retryFrame = window.requestAnimationFrame(startPlayback);
      }
    };

    video.addEventListener("loadedmetadata", startPlayback);
    video.addEventListener("loadeddata", startPlayback);
    video.addEventListener("canplay", startPlayback);
    video.addEventListener("canplaythrough", startPlayback);
    video.addEventListener("ended", restartAtEnd);
    video.addEventListener("pause", recoverPausedPlayback);
    document.addEventListener("visibilitychange", resumeWhenVisible);
    window.addEventListener("pageshow", startPlayback);
    // Recharger explicitement l'URL directe si le navigateur n'a pas encore
    // initialisé le média après l'hydratation.
    if (video.networkState === HTMLMediaElement.NETWORK_EMPTY) video.load();
    startPlayback();

    return () => {
      window.cancelAnimationFrame(retryFrame);
      video.removeEventListener("loadedmetadata", startPlayback);
      video.removeEventListener("loadeddata", startPlayback);
      video.removeEventListener("canplay", startPlayback);
      video.removeEventListener("canplaythrough", startPlayback);
      video.removeEventListener("ended", restartAtEnd);
      video.removeEventListener("pause", recoverPausedPlayback);
      document.removeEventListener("visibilitychange", resumeWhenVisible);
      window.removeEventListener("pageshow", startPlayback);
    };
  }, []);

  return (
    <SiteLayout>
      <section className="garrot-hero relative isolate overflow-hidden text-white">
        <img key={heroSlides[heroIndex].image} src={heroSlides[heroIndex].image} alt={heroSlides[heroIndex].alt} className="absolute inset-0 -z-20 h-full w-full animate-[heroFade_.9s_ease] motion-safe:animate-[heroZoom_6s_ease-in-out_infinite_alternate] object-cover object-center" fetchPriority="high" decoding="async" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071b4b]/95 via-[#0b2860]/85 to-[#0b2860]/30" />
        <div className="container relative grid min-w-0 grid-cols-1 items-center gap-8 py-10 sm:min-h-[560px] sm:gap-10 sm:py-14 lg:min-h-[620px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:gap-12 lg:py-16">
          <div className="w-full min-w-0 max-w-2xl">
            <span className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold uppercase tracking-[.12em] backdrop-blur sm:px-4 sm:tracking-[.16em]">
              <span className="h-2 w-2 rounded-full bg-orange-400" /> Mutuelle d’assistance et de solidarité
            </span>
            <h1 className="mt-6 break-words text-3xl font-extrabold leading-[1.08] tracking-tight sm:mt-7 sm:text-5xl lg:text-[3.8rem]">
              La solidarité qui vous relève, <span className="text-orange-300">la mutuelle qui vous soutient.</span>
            </h1>
            <p className="mt-5 max-w-xl break-words text-base leading-7 text-white/85 sm:mt-6 sm:text-lg sm:leading-8">
              Une organisation de solidarité qui rassemble les membres, accompagne les familles et met en place des mécanismes d’assistance dans les moments importants de la vie.
            </p>
            <div className="mt-7 flex w-full min-w-0 flex-col gap-3 sm:mt-9 sm:flex-row">
              <Button asChild size="lg" className="h-12 w-full min-w-0 justify-center bg-orange-500 px-4 font-bold text-white hover:bg-orange-600 sm:w-auto sm:px-6">
                <Link to="/join">Adhérer <ArrowUpRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 w-full min-w-0 justify-center border-white/60 bg-white/5 px-4 text-white hover:bg-white/15 hover:text-white sm:w-auto sm:px-6">
                <Link to="/about">Découvrir la mutuelle</Link>
              </Button>
            </div>
            <div className="mt-7 flex max-w-full flex-wrap items-center gap-2" aria-label="Choisir une image de présentation">{heroSlides.map((slide, i) => <button key={slide.image} type="button" onClick={() => setHeroIndex(i)} aria-label={"Afficher l’image " + (i + 1)} aria-pressed={heroIndex === i} className={"h-1.5 rounded-full transition-all " + (heroIndex === i ? "w-9 bg-orange-400" : "w-3 bg-white/50 hover:bg-white")} />)}</div>
            <div className="mt-7 flex min-w-0 flex-wrap gap-x-5 gap-y-3 text-sm font-semibold text-white/85">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-orange-300" /> Des règles définies</span>
              <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-orange-300" /> Une communauté</span>
              <span className="inline-flex items-center gap-2"><HeartHandshake className="h-4 w-4 text-orange-300" /> L’entraide organisée</span>
            </div>
          </div>
          <div className="block w-full min-w-0">
            <div className="ml-auto w-full min-w-0 max-w-[440px] rounded-[2rem] border border-white/30 bg-white/10 p-3 shadow-2xl backdrop-blur-sm">
              <video
                ref={heroVideoRef}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                poster="/logo-le-garrot.png"
                aria-label="Animation du logo de la Mutuelle d’Assistance LE GARROT"
                onClick={() => {
                  const video = heroVideoRef.current;
                  if (video) {
                    video.muted = true;
                    void video.play().catch(() => undefined);
                  }
                }}
                className="block h-[220px] w-full max-w-full rounded-[1.4rem] bg-[#071735] object-contain sm:h-[260px] lg:h-[330px]"
              >
                <source src="/816921794_1797417111897304.mp4" type="video/mp4" />
              </video>
              <div className="flex min-w-0 items-center gap-3 px-2 py-4 sm:gap-4 sm:px-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-500"><HeartHandshake className="h-6 w-6" /></span>
                <div className="min-w-0"><p className="break-words font-bold">Une présence à vos côtés</p><p className="mt-1 text-sm text-white/75">Une mutuelle à l’écoute de ses membres et de leurs familles.</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 -mt-8">
        <div className="container">
          <div className="grid overflow-hidden rounded-2xl border bg-white shadow-xl grid-cols-2 sm:grid-cols-4">
            {Object.entries(FORMULES).map(([key, formule]) => (
              <div key={key} className="flex min-w-0 flex-col justify-between gap-2 border-b border-r border-slate-100 p-3 last:border-r-0 sm:border-b-0 sm:p-4 lg:p-5">
                <div><p className="min-h-[2.5rem] text-[10px] font-extrabold uppercase leading-5 tracking-[.08em] text-orange-600 sm:text-xs">Formule {formule.label}</p><p className="mt-1 text-xs text-slate-500">Droit d’adhésion</p></div>
                <p className="shrink-0 whitespace-nowrap font-display text-lg font-extrabold text-[#10275a] sm:text-xl lg:text-2xl">{formatFCFA(formule.montant)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-9 md:py-12">
        <div className="mx-auto w-full text-center">
          <p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">Notre raison d’être</p>
          <h2 className="mt-4 whitespace-normal text-3xl font-extrabold leading-tight text-[#10275a] sm:text-4xl lg:whitespace-nowrap">Faire de la solidarité une force concrète pour les familles.</h2>
          <p className="mx-auto mt-5 max-w-5xl text-base leading-8 text-slate-600">LE GARROT s’appuie sur des règles communes, une organisation dédiée et l’engagement de ses membres. Chacun connaît les conditions d’adhésion, les droits associés et les démarches à suivre.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: ShieldCheck, titre: "Des règles claires", texte: "Les droits, les obligations et les conditions des prestations sont définis et accessibles." },
            { icon: HandHeart, titre: "Une entraide organisée", texte: "La solidarité repose sur un cadre collectif et un suivi des situations individuelles." },
            { icon: Users, titre: "Une proximité réelle", texte: "La mutuelle accompagne les membres dans leurs démarches et le suivi de leurs dossiers." },
          ].map((item) => <article key={item.titre} className="rounded-2xl border border-slate-200 bg-white p-7 transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-12 w-12 place-items-center rounded-xl bg-orange-50 text-orange-600"><item.icon className="h-6 w-6" /></span><h3 className="mt-5 text-xl font-bold text-[#10275a]">{item.titre}</h3><p className="mt-3 text-sm leading-7 text-slate-600">{item.texte}</p></article>)}
        </div>
      </section>

      <section className="bg-[#f3f6fb] py-9 md:py-12">
        <div className="container">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div className="max-w-none"><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">Nos prestations</p><h2 className="mt-3 text-3xl font-extrabold text-[#10275a] sm:text-4xl lg:whitespace-nowrap">Un cadre d’accompagnement pour les membres.</h2><p className="mt-4 leading-7 text-slate-600">Découvrez les principaux dispositifs prévus par la mutuelle et leurs conditions d’application.</p></div>
            <Link to="/services" className="inline-flex items-center gap-2 font-bold text-[#10275a] hover:text-orange-600">Toutes les prestations <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-7 grid gap-4 lg:grid-cols-3">
            {prestations.map((p) => <article key={p.titre} className="group overflow-hidden rounded-2xl bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"><div className="overflow-hidden"><img src={p.image} alt={p.alt} className="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.04]" loading="lazy" decoding="async" /></div><div className="p-6"><span className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-orange-600"><p.icon className="h-5 w-5" /></span><h3 className="mt-4 text-xl font-bold text-[#10275a]">{p.titre}</h3><p className="mt-3  text-sm leading-7 text-slate-600">{p.texte}</p><Link to={p.lien} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-orange-600">En savoir plus <ArrowRight className="h-4 w-4" /></Link></div></article>)}
          </div>
        </div>
      </section>


      <section className="overflow-hidden border-y border-slate-200 bg-white py-10 sm:py-14">
        <div className="container">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">Écosystème</p><h2 className="mt-2 text-2xl font-extrabold text-[#10275a] sm:text-3xl">Partenaires</h2></div>
          </div>
          <style>{`@keyframes garrotPartnerMarquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}@media(prefers-reduced-motion:reduce){.garrot-partner-track{animation:none!important}}`}</style>
          <div className="relative overflow-hidden rounded-2xl bg-[#10275a] py-3">
            <div className="garrot-partner-track flex w-max gap-3 motion-safe:animate-[garrotPartnerMarquee_55s_linear_infinite]">
              {[...[
                "/1797408175784.jpg","/1797408190436.jpg","/1797408204116.png","/1797408209930.png","/1797408214629.png",
                "/1797408223969.png","/1797408228582.png","/1797408249772.png","/1797408275942.png","/1797408324672.png"
              ],...[
                "/1797408175784.jpg","/1797408190436.jpg","/1797408204116.png","/1797408209930.png","/1797408214629.png",
                "/1797408223969.png","/1797408228582.png","/1797408249772.png","/1797408275942.png","/1797408324672.png"
              ]].map((image,index)=><div key={image+index} className="h-28 w-48 shrink-0 overflow-hidden rounded-xl border border-white/15 sm:h-36 sm:w-64"><img src={image} alt="Illustration de la vie de la mutuelle" loading="lazy" className="h-full w-full object-cover transition duration-700 hover:scale-110"/></div>)}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {["MUGEFCI","CNPS","NSIA Assurances","SanlamAllianz","Orange Money","Wave","MTN MoMo","Moov Money","Services funéraires"].map((name)=><span key={name} className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#10275a]">{name}</span>)}
          </div>
        </div>
      </section>

      <section id="communaute" className="container grid items-center gap-8 py-9 md:py-12 lg:grid-cols-[.95fr_1.05fr]">
        <div className="grid grid-cols-2 gap-3">
          <img src="/1797408209930.png" alt="Des membres échangent autour d’un moment familial" className="mt-10 h-64 w-full rounded-2xl object-cover" loading="lazy" />
          <img src="/1797408214629.png" alt="Une famille réunie à la maison" className="h-64 w-full rounded-2xl object-cover" loading="lazy" />
          <img src="/1797408223969.png" alt="Des membres réunis dans un cadre convivial" className="col-span-2 h-56 w-full rounded-2xl object-cover" loading="lazy" />
        </div>
        <div className="max-w-xl">
          <p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">La vie de communauté</p>
          <h2 className="mt-3 max-w-2xl text-balance text-3xl font-extrabold leading-tight text-[#10275a] sm:text-4xl">Au-delà des prestations, cultiver <span className="whitespace-nowrap">les liens</span> qui nous unissent.</h2>
          <p className="mt-5 leading-8 text-slate-600">La mutuelle encourage les moments de rencontre et de partage entre les membres et leurs proches. Ces temps de vie collective contribuent à faire grandir l’esprit de solidarité.</p>
          <div className="mt-7 space-y-4">{tempsForts.map((t) => <div key={t.titre} className="flex gap-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600"><t.icon className="h-5 w-5" /></span><div><p className="font-bold text-[#10275a]">{t.titre}</p><p className="mt-1 text-sm text-slate-600">{t.texte}</p></div></div>)}</div>
          <Button asChild className="mt-8 bg-[#10275a] hover:bg-[#193b7e]"><Link to="/about">En savoir plus <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </div>
      </section>

      <ActualitesTeaser />
      <QuestionnaireAvis />

      <section className="bg-[#10275a] py-9 text-white">
        <div className="container grid items-center gap-10 lg:grid-cols-[1fr_420px]">
          <div className="max-w-2xl"><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-300">Rejoindre LE GARROT</p><h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">Construisons ensemble une solidarité durable.</h2><p className="mt-5 leading-8 text-white/75">Prenez connaissance des conditions et préparez votre demande d’adhésion en ligne. La Mutuelle examinera votre dossier et vous accompagnera dans les prochaines étapes.</p><div className="mt-8 flex flex-wrap gap-3"><Button asChild size="lg" className="w-full justify-center bg-orange-500 text-white hover:bg-orange-600 sm:w-auto"><Link to="/join">Adhérer <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button><Button asChild size="lg" variant="outline" className="w-full justify-center border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white sm:w-auto"><Link to="/contact">Contacter la Mutuelle</Link></Button></div></div>
          <img src="/1797408275942.png" alt="Une personne prépare son dossier d’adhésion" className="h-72 w-full rounded-2xl object-cover shadow-2xl" loading="lazy" />
        </div>
      </section>
    </SiteLayout>
  );
}
