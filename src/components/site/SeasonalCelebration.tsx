import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Gift, Sparkles, X, ArrowUpRight, PartyPopper } from "lucide-react";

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

  if (!campaign || dismissed === campaign.id) return null;

  const Icon = campaign.icon;
  const close = () => {
    try {
      window.sessionStorage.setItem("garrot-seasonal-dismissed", campaign.id);
    } catch {
      // La fermeture reste effective même si le stockage de session est indisponible.
    }
    setDismissed(campaign.id);
  };

  return (
    <>
      <style>{`
        @keyframes garrotSeasonalEnter {
          0% { opacity: 0; transform: translate3d(0, 22px, 0) scale(.96); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes garrotSeasonalGlow {
          0%, 100% { opacity: .35; transform: scale(.92); }
          50% { opacity: .8; transform: scale(1.08); }
        }
        @keyframes garrotSeasonalFloat {
          0%, 100% { transform: translateY(0) rotate(-5deg); }
          50% { transform: translateY(-7px) rotate(5deg); }
        }
        .garrot-seasonal-card { animation: garrotSeasonalEnter .55s cubic-bezier(.2,.8,.2,1) both; }
        .garrot-seasonal-glow { animation: garrotSeasonalGlow 3.2s ease-in-out infinite; }
        .garrot-seasonal-icon { animation: garrotSeasonalFloat 4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .garrot-seasonal-card, .garrot-seasonal-glow, .garrot-seasonal-icon { animation: none !important; }
        }
      `}</style>
      <aside
        aria-label={campaign.title}
        aria-live="polite"
        className="garrot-seasonal-card fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-3 z-[70] w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-[1.4rem] border border-white/70 bg-white shadow-[0_22px_70px_rgba(7,24,55,.28)] sm:bottom-6 sm:left-6 sm:w-[min(25rem,calc(100vw-3rem))]"
      >
        <div className="relative overflow-hidden bg-[#10275a] px-5 pb-5 pt-5 text-white">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-orange-400/25 blur-2xl garrot-seasonal-glow" />
          <div className="pointer-events-none absolute -bottom-16 left-12 h-32 w-32 rounded-full bg-sky-300/15 blur-2xl" />
          <button
            type="button"
            onClick={close}
            aria-label="Fermer le message des fêtes"
            className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-white/10 text-white/90 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="relative flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.2em] text-orange-200">
            <Sparkles className="h-3.5 w-3.5" />
            {campaign.eyebrow}
          </div>
          <div className="relative mt-4 flex items-center gap-4">
            <div className="garrot-seasonal-icon grid h-[4.25rem] w-[4.25rem] shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 shadow-inner backdrop-blur">
              <Icon className="h-9 w-9 text-orange-300" strokeWidth={1.7} />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[1.65rem] font-black leading-tight tracking-tight">{campaign.title}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[.13em] text-white/65">Mutuelle d’Assistance LE GARROT</p>
            </div>
          </div>
          <div className="pointer-events-none absolute right-8 top-[5.5rem] text-orange-200/80"><Sparkles className="h-4 w-4" /></div>
          <div className="pointer-events-none absolute bottom-5 right-6 text-white/40"><Sparkles className="h-3 w-3" /></div>
        </div>
        <div className="bg-white px-5 pb-5 pt-4">
          <p className="text-[13px] leading-[1.65] text-slate-600">{campaign.message}</p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Link
              to="/about"
              onClick={close}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
            >
              {campaign.action}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <span className="text-[10px] font-bold tracking-wide text-[#10275a]/45">ENSEMBLE, PLUS FORTS</span>
          </div>
        </div>
      </aside>
    </>
  );
}
