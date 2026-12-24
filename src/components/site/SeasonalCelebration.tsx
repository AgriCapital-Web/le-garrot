import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Gift, Sparkles, X, ArrowUpRight, PartyPopper, HeartHandshake } from "lucide-react";

type Campaign = {
  id: "noel" | "nouvel-an";
  eyebrow: string;
  title: string;
  message: string;
  action: string;
  icon: typeof Gift;
};

function getActiveCampaign(now: Date): Campaign | null {
  const year = now.getFullYear();
  for (const y of [year - 1, year, year + 1]) {
    const christmasStart = new Date(y, 11, 21, 0, 0, 0);
    const christmasEnd = new Date(y, 11, 25, 1, 0, 0);
    if (now >= christmasStart && now < christmasEnd) {
      return {
        id: "noel",
        eyebrow: "La magie des fêtes",
        title: "Joyeux Noël !",
        message: "Que cette fête apporte paix, joie et chaleur à chaque membre et à toutes les familles de la grande communauté LE GARROT.",
        action: "Découvrir la mutuelle",
        icon: Gift,
      };
    }
    const newYearStart = new Date(y, 11, 26, 1, 0, 0);
    const newYearEnd = new Date(y + 1, 0, 1, 1, 0, 0);
    if (now >= newYearStart && now < newYearEnd) {
      return {
        id: "nouvel-an",
        eyebrow: "Une nouvelle année ensemble",
        title: "Bonne année !",
        message: "Que la nouvelle année soit remplie de santé, de réussite et de solidarité pour vous et vos proches. Merci de faire vivre l’esprit LE GARROT.",
        action: "En savoir plus",
        icon: PartyPopper,
      };
    }
  }
  return null;
}

export function SeasonalCelebration() {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setCampaign(getActiveCampaign(new Date()));
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!campaign) return;
    try {
      setDismissed(window.sessionStorage.getItem("garrot-seasonal-dismissed"));
    } catch {
      setDismissed(null);
    }
  }, [campaign?.id]);

  useEffect(() => {
    if (!campaign || dismissed === campaign.id) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [campaign?.id, dismissed]);

  if (!campaign || dismissed === campaign.id) return null;

  const Icon = campaign.icon;
  const close = () => {
    try { window.sessionStorage.setItem("garrot-seasonal-dismissed", campaign.id); } catch { /* fermeture locale */ }
    setDismissed(campaign.id);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#071735]/80 p-0 backdrop-blur-lg animate-[garrot-overlay-in_650ms_ease-out_both] sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="garrot-seasonal-title"
    >
      <section className="relative max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] border border-white/40 bg-white shadow-[0_30px_100px_rgba(0,0,0,.35)] animate-[garrot-dialog-in_850ms_cubic-bezier(.16,1,.3,1)_both] sm:rounded-[2rem]">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-slate-100">
          <div className="h-full w-full rounded-full bg-orange-500" />
        </div>
        <button type="button" onClick={close} aria-label="Fermer le message des fêtes" className="absolute right-4 top-5 z-20 grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">
          <X className="h-5 w-5" />
        </button>
        <div className="p-5 pt-9 sm:p-9 sm:pt-11">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#10275a] text-white shadow-lg shadow-blue-950/15">
              <HeartHandshake className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-orange-600">{campaign.eyebrow}</p>
              <p className="text-2xl font-black tracking-tight text-[#10275a]">LE GARROT <span className="text-orange-500">2.0</span></p>
            </div>
          </div>

          <div className="relative mt-7 overflow-hidden rounded-[1.6rem] bg-[#10275a] px-5 py-7 text-center text-white sm:px-8 sm:py-9">
            <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-orange-400/25 blur-3xl animate-pulse" />
            <div className="pointer-events-none absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-sky-300/15 blur-3xl animate-pulse" />
            <div className="relative mx-auto mb-5 grid h-32 w-32 place-items-center sm:h-36 sm:w-36">
              <span className="absolute inset-0 rounded-full border border-orange-300/70 animate-[garrot-logo-orbit_5s_linear_infinite]" />
              <span className="absolute inset-3 rounded-full bg-orange-400/10 shadow-[0_0_55px_rgba(242,140,40,.25)] animate-pulse" />
              <span className="relative z-10 grid h-24 w-24 place-items-center rounded-[1.7rem] border border-white/20 bg-white/10 shadow-xl animate-[garrot-logo-float_3s_ease-in-out_infinite]">
                <Icon className="h-14 w-14 text-orange-300" strokeWidth={1.5} />
              </span>
              <Sparkles className="absolute right-0 top-2 h-5 w-5 text-orange-200 animate-pulse" />
              <Sparkles className="absolute bottom-1 left-0 h-4 w-4 text-white/70 animate-pulse" />
            </div>
            <p className="relative text-[10px] font-extrabold uppercase tracking-[.24em] text-orange-200">{campaign.eyebrow}</p>
            <h2 id="garrot-seasonal-title" className="relative mt-2 text-3xl font-black tracking-tight sm:text-4xl">{campaign.title}</h2>
            <p className="relative mx-auto mt-3 max-w-md text-sm leading-6 text-white/80">Mutuelle d’Assistance LE GARROT</p>
          </div>

          <p className="mt-6 text-center text-sm leading-7 text-slate-600 sm:text-base">{campaign.message}</p>
          <div className="mt-6 flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
            <button type="button" onClick={close} className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-500 transition hover:bg-slate-100">Fermer pour le moment</button>
            <Link to="/about" onClick={close} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2">
              {campaign.action}<ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <p className="mt-4 text-center text-[10px] font-bold tracking-[.16em] text-[#10275a]/40">ENSEMBLE, PLUS FORTS</p>
        </div>
      </section>
    </div>
  );
}
