import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Gift, Sparkles, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppButton } from "./WhatsAppButton";
import { Garrot } from "./Garrot";

const APP_ACCESS_PATHS = new Set(["/join", "/adhesion", "/signup", "/login", "/be/login", "/reset"]);
const AppAccessFooter = () => (
  <footer className="mt-auto border-t border-slate-200 bg-white px-4 py-4 text-center">
    <p className="text-sm font-extrabold tracking-wide text-[#10275a]">LE GARROT 2.0</p>
    <p className="mt-1 text-xs font-medium text-slate-600">
      Support - <a className="whitespace-nowrap hover:text-[#10275a]" href="tel:+2250502022805">(+225) 05 02 02 28 05</a>
      <span aria-hidden="true"> / </span>
      <a className="whitespace-nowrap hover:text-[#10275a]" href="tel:+2250709253090">07 09 25 30 90</a>
    </p>
  </footer>
);



const garrotSeasonalStyles = `.garrot-seasonal-overlay{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:1.25rem;background:rgba(4,12,32,.68);backdrop-filter:blur(8px);animation:seasonalFade .45s ease both}.garrot-seasonal-card{--garrot-seasonal-accent:#ffb15c;position:relative;width:min(100%,540px);overflow:hidden;padding:3.2rem 2.4rem 2.4rem;border:1px solid rgba(255,255,255,.24);border-radius:26px;color:#fff;text-align:center;background:radial-gradient(circle at 50% 0%,rgba(255,255,255,.15),transparent 42%),linear-gradient(145deg,#10275a,#071735 75%);box-shadow:0 30px 100px rgba(0,0,0,.4);animation:seasonalRise .7s cubic-bezier(.2,.8,.2,1) both}.garrot-seasonal-card.is-new-year{background:radial-gradient(circle at 50% 0%,rgba(255,255,255,.18),transparent 42%),linear-gradient(145deg,#142b52,#09172f 78%)}.garrot-seasonal-theme-1{--garrot-seasonal-accent:#ffd08a}.garrot-seasonal-theme-2{--garrot-seasonal-accent:#ffad65}.garrot-seasonal-theme-3{--garrot-seasonal-accent:#9fc6ff}
.garrot-seasonal-theme-1 .garrot-seasonal-decoration span{animation-name:seasonalDrift;animation-duration:6.5s}
.garrot-seasonal-theme-2 .garrot-seasonal-decoration span{animation-name:seasonalTwinkle;animation-duration:3.8s}
.garrot-seasonal-theme-3 .garrot-seasonal-decoration span{animation-name:seasonalOrbit;animation-duration:7s}
.garrot-seasonal-theme-1{animation-name:seasonalZoomIn}
.garrot-seasonal-theme-2{animation-name:seasonalSoftReveal}
@keyframes seasonalDrift{0%{transform:translate3d(-28px,-8px,0) rotate(-30deg);opacity:0}18%,82%{opacity:.85}100%{transform:translate3d(45px,480px,0) rotate(180deg);opacity:0}}
@keyframes seasonalTwinkle{0%,100%{transform:scale(.5) rotate(0);opacity:0}25%,75%{transform:scale(1.2) rotate(90deg);opacity:.9}50%{transform:scale(.7) rotate(180deg);opacity:.35}}
@keyframes seasonalOrbit{0%{transform:translate3d(0,-10px,0) rotate(0) scale(.65);opacity:0}20%,80%{opacity:.8}100%{transform:translate3d(25px,460px,0) rotate(360deg) scale(1.2);opacity:0}}
@keyframes seasonalZoomIn{from{opacity:0;transform:translateY(18px) scale(.88)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes seasonalSoftReveal{from{opacity:0;transform:translateY(12px) scale(1.03);filter:blur(8px)}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}.garrot-seasonal-close{position:absolute;z-index:2;top:1rem;right:1rem;display:grid;width:38px;height:38px;place-items:center;border:1px solid rgba(255,255,255,.2);border-radius:50%;color:#fff;background:rgba(255,255,255,.08);transition:background .2s,transform .2s}.garrot-seasonal-close:hover{background:rgba(255,255,255,.18);transform:rotate(90deg)}.garrot-seasonal-decoration{position:absolute;inset:0;pointer-events:none;overflow:hidden}.garrot-seasonal-decoration span{position:absolute;top:-12%;left:calc(8% + var(--ornament-index)*15%);color:var(--garrot-seasonal-accent);font-size:clamp(1rem,3vw,1.8rem);opacity:0;animation:seasonalFall 5.5s ease-in-out infinite;animation-delay:calc(var(--ornament-index)*-.8s)}.garrot-seasonal-emblem{position:relative;display:grid;width:68px;height:68px;margin:0 auto 1.2rem;place-items:center;border:1px solid color-mix(in srgb,var(--garrot-seasonal-accent),transparent 38%);border-radius:50%;color:var(--garrot-seasonal-accent);background:rgba(255,255,255,.07);animation:seasonalPulse 3s ease-in-out infinite}.garrot-seasonal-kicker{position:relative;margin:0 0 .65rem;color:var(--garrot-seasonal-accent);font-size:.68rem;font-weight:800;letter-spacing:.28em}.garrot-seasonal-card h2{position:relative;margin:0;color:#fff;font-family:'Sora',sans-serif;font-size:clamp(2rem,6vw,3.2rem);font-weight:800;letter-spacing:-.045em}.garrot-seasonal-rule{position:relative;width:64px;height:2px;margin:1.35rem auto;background:var(--garrot-seasonal-accent);border-radius:2px}.garrot-seasonal-message{position:relative;max-width:390px;margin:0 auto;color:rgba(255,255,255,.86);font-size:1rem;line-height:1.8}.garrot-seasonal-signature{position:relative;margin:1.4rem 0 1.8rem;color:var(--garrot-seasonal-accent);font-size:.76rem;font-weight:700;letter-spacing:.06em}.garrot-seasonal-continue{position:relative;min-height:46px;padding:.75rem 1.5rem;border:1px solid color-mix(in srgb,var(--garrot-seasonal-accent),transparent 25%);border-radius:999px;color:#fff;background:rgba(255,255,255,.09);font-size:.88rem;font-weight:700;transition:background .2s,transform .2s}.garrot-seasonal-continue:hover{background:rgba(255,255,255,.17);transform:translateY(-2px)}@keyframes seasonalFade{from{opacity:0}to{opacity:1}}@keyframes seasonalRise{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}@keyframes seasonalFall{0%{transform:translate3d(0,-10px,0) rotate(0);opacity:0}15%{opacity:.8}85%{opacity:.8}100%{transform:translate3d(34px,500px,0) rotate(260deg);opacity:0}}@keyframes seasonalPulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--garrot-seasonal-accent),transparent 82%)}50%{box-shadow:0 0 0 12px color-mix(in srgb,var(--garrot-seasonal-accent),transparent 94%)}}@media(max-width:560px){.garrot-seasonal-card{padding:3rem 1.4rem 1.8rem;border-radius:22px}.garrot-seasonal-message{font-size:.93rem;line-height:1.7}}@media(prefers-reduced-motion:reduce){.garrot-seasonal-overlay,.garrot-seasonal-card,.garrot-seasonal-emblem,.garrot-seasonal-decoration span{animation:none!important}.garrot-seasonal-decoration{display:none}}
/* Compact seasonal greeting stays above the year-end promotion launcher. */
.garrot-seasonal-launcher{position:fixed;right:12px;bottom:calc(max(6.25rem,env(safe-area-inset-bottom) + 5.75rem) + 4.5rem);z-index:80;display:inline-flex;align-items:center;gap:.55rem;min-height:44px;padding:.55rem .9rem;border:1px solid rgba(213,173,88,.75);border-radius:999px;color:#fff;background:linear-gradient(135deg,#145b3b,#092d21);box-shadow:0 8px 26px rgba(6,78,59,.28);font-size:.78rem;font-weight:800;letter-spacing:.01em;transition:transform .2s,box-shadow .2s,background .2s;animation:seasonalLauncherIn .55s cubic-bezier(.2,.8,.2,1) both}
.garrot-seasonal-launcher:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(6,78,59,.36);background:linear-gradient(135deg,#176c45,#0b3828)}
.garrot-seasonal-launcher-icon{display:grid;width:29px;height:29px;place-items:center;border-radius:50%;color:#173b29;background:#e9c978}
.garrot-seasonal-launcher-sparkle{color:#e9c978}
@keyframes seasonalLauncherIn{from{opacity:0;transform:translateY(12px) scale(.94)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(min-width:640px){.garrot-seasonal-launcher{right:24px}}
@media(prefers-reduced-motion:reduce){.garrot-seasonal-launcher{animation:none;transition:none}}
`;

type Celebration = {
  id: string;
  title: string;
  message: string;
  category: "civil" | "religious" | "family" | "international" | "commercial";
  month: number;
  day: number;
};

type ActiveCelebration = Celebration & { year: number; dateKey: string };

const fixedCelebrations: Celebration[] = [
  { id: "new-year", title: "Bonne année", message: "Que cette nouvelle année ouvre la voie à de belles réalisations, à la santé et à la prospérité. Merci de faire vivre la solidarité avec LE GARROT.", category: "civil", month: 1, day: 1 },
  { id: "valentines-day", title: "Bonne Saint-Valentin", message: "En cette journée dédiée à l’amour et à l’affection, LE GARROT vous souhaite de beaux moments de partage avec ceux qui comptent.", category: "commercial", month: 2, day: 14 },
  { id: "womens-day", title: "Bonne Journée internationale des droits des femmes", message: "À toutes les femmes qui entreprennent, construisent, transmettent et font avancer nos communautés : honneur à votre courage et à votre contribution.", category: "international", month: 3, day: 8 },
  { id: "labour-day", title: "Bonne fête du Travail", message: "Nous célébrons le travail, le savoir-faire et l’engagement de toutes celles et ceux qui bâtissent l’avenir chaque jour. Bonne fête du Travail !", category: "civil", month: 5, day: 1 },
  { id: "africa-day", title: "Bonne Journée de l’Afrique", message: "Célébrons la richesse de notre continent, ses talents, ses cultures et son immense potentiel. Ensemble, cultivons l’avenir de l’Afrique.", category: "international", month: 5, day: 25 },
  { id: "childrens-day", title: "Bonne Journée de l’enfant africain", message: "Chaque enfant mérite de grandir, d’apprendre et de rêver dans un environnement sûr et plein d’opportunités. Pensons à leur avenir.", category: "international", month: 6, day: 16 },
  { id: "environment-day", title: "Bonne Journée mondiale de l’environnement", message: "Protéger la terre, préserver les ressources et transmettre un environnement durable : chaque geste compte pour les générations futures.", category: "international", month: 6, day: 5 },
  { id: "music-day", title: "Bonne fête de la Musique", message: "La musique rassemble, inspire et fait vivre nos cultures. LE GARROT souhaite une belle fête de la Musique à tous les artistes et mélomanes.", category: "international", month: 6, day: 21 },
  { id: "independence-day", title: "Bonne fête de l’Indépendance", message: "En ce 7 août, célébrons la Côte d’Ivoire, son histoire, son unité et son avenir. Bonne fête nationale à toutes et à tous !", category: "civil", month: 8, day: 7 },
  { id: "assumption", title: "Bonne fête de l’Assomption", message: "LE GARROT souhaite une belle fête de l’Assomption à toutes celles et ceux qui la célèbrent.", category: "religious", month: 8, day: 15 },
  { id: "peace-day", title: "Journée nationale de la Paix", message: "La paix se construit chaque jour par le respect, le dialogue et la solidarité. Cultivons ensemble un avenir de paix en Côte d’Ivoire.", category: "civil", month: 11, day: 15 },
  { id: "all-saints", title: "Bonne fête de la Toussaint", message: "En cette journée de la Toussaint, LE GARROT adresse ses pensées respectueuses à toutes les familles qui se recueillent et honorent la mémoire de leurs proches.", category: "religious", month: 11, day: 1 },
  { id: "halloween", title: "Bonne fête d’Halloween", message: "Une petite pensée festive pour cette journée pleine de créativité, de partage et de sourires. Belle célébration à tous !", category: "commercial", month: 10, day: 31 },
  { id: "christmas", title: "Joyeux Noël", message: "Que cette fête apporte paix, joie et espérance à vos familles. Toute l’équipe LE GARROT vous souhaite un merveilleux Noël.", category: "religious", month: 12, day: 25 },
];

function utcDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day));
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utcDate(year, month, day);
}

function addDays(date: Date, amount: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + amount);
  return result;
}

function nthWeekdayOfMonth(year: number, month: number, weekday: number, occurrence: number) {
  const first = utcDate(year, month, 1);
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return utcDate(year, month, 1 + offset + (occurrence - 1) * 7);
}

function lastSundayOfMay(year: number) {
  const last = utcDate(year, 6, 0);
  return utcDate(year, 5, last.getUTCDay() === 0 ? last.getUTCDate() : last.getUTCDate() - last.getUTCDay());
}

function islamicDateForGregorian(date: Date): { month: number; day: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      timeZone: "Africa/Abidjan",
      month: "numeric",
      day: "numeric",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return { month: Number(values.month), day: Number(values.day) };
  } catch {
    return null;
  }
}

function islamicCelebrations(year: number): ActiveCelebration[] {
  const found: ActiveCelebration[] = [];
  const wanted = [
    { month: 1, day: 1, id: "islamic-new-year", title: "Bonne année musulmane", message: "À l’occasion de la nouvelle année hégirienne, LE GARROT adresse ses meilleurs vœux de paix, de santé et de bénédictions à toute la communauté musulmane.", category: "religious" as const, offset: 0 },
    { month: 3, day: 12, id: "maouloud", title: "Bonne célébration du Maouloud", message: "En cette journée de commémoration du Maouloud, LE GARROT adresse ses pensées respectueuses et ses vœux de paix à toute la communauté musulmane.", category: "religious" as const, offset: 1 },
    { month: 9, day: 27, id: "laylat-al-qadr", title: "Bonne Nuit du Destin", message: "En cette période spirituelle de la Nuit du Destin, LE GARROT souhaite paix, recueillement et bénédictions à toute la communauté musulmane.", category: "religious" as const, offset: 1 },
    { month: 10, day: 1, id: "eid-al-fitr", title: "Bonne fête de l’Aïd el-Fitr", message: "À l’occasion de l’Aïd el-Fitr, LE GARROT souhaite une excellente fête à toute la communauté musulmane. Paix, partage et fraternité à toutes les familles.", category: "religious" as const, offset: 0 },
    { month: 12, day: 10, id: "eid-al-adha", title: "Bonne fête de la Tabaski", message: "À l’occasion de la Tabaski, LE GARROT adresse ses meilleurs vœux de paix, de partage et de solidarité à toute la communauté musulmane.", category: "religious" as const, offset: 0 },
  ];

  const start = utcDate(year, 1, 1);
  const end = utcDate(year, 12, 31);
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    const islamic = islamicDateForGregorian(cursor);
    if (!islamic) continue;
    for (const item of wanted) {
      if (islamic.month !== item.month || islamic.day !== item.day) continue;
      const actual = addDays(cursor, item.offset);
      found.push({
        id: item.id,
        title: item.title,
        message: item.message,
        category: item.category,
        month: actual.getUTCMonth() + 1,
        day: actual.getUTCDate(),
        year,
        dateKey: dateKey(actual),
      });
    }
  }
  return found;
}

function getCurrentAbidjanDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Abidjan",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day) };
}

function getCelebrationForToday(): ActiveCelebration | null {
  const { year, month, day } = getCurrentAbidjanDate();
  const today = dateKey(utcDate(year, month, day));
  const celebrations: ActiveCelebration[] = fixedCelebrations.map((item) => ({
    ...item,
    year,
    dateKey: dateKey(utcDate(year, item.month, item.day)),
  }));

  const easter = easterSunday(year);
  const easterEvents = [
    { id: "good-friday", title: "Vendredi saint", message: "En cette journée de recueillement, LE GARROT adresse ses pensées respectueuses à toutes les personnes qui observent cette célébration.", offset: -2 },
    { id: "easter", title: "Joyeuses fêtes de Pâques", message: "Que Pâques soit pour chacun un temps d’espérance, de paix et de renouveau. Toute l’équipe LE GARROT vous souhaite de belles fêtes.", offset: 0 },
    { id: "easter-monday", title: "Bon lundi de Pâques", message: "Toute l’équipe LE GARROT vous souhaite un agréable lundi de Pâques, placé sous le signe de la paix, du partage et de l’espérance.", offset: 1 },
    { id: "ascension", title: "Bonne fête de l’Ascension", message: "LE GARROT souhaite une belle fête de l’Ascension à toutes celles et ceux qui la célèbrent.", offset: 39 },
    { id: "pentecost", title: "Bonne fête de Pentecôte", message: "Que cette fête soit un moment de paix, de fraternité et de renouveau. Bonne Pentecôte à toutes et à tous.", offset: 49 },
    { id: "whit-monday", title: "Bon lundi de Pentecôte", message: "LE GARROT vous souhaite un agréable lundi de Pentecôte, dans la paix et le partage.", offset: 50 },
  ];
  for (const event of easterEvents) {
    const date = addDays(easter, event.offset);
    celebrations.push({
      id: event.id, title: event.title, message: event.message, category: "religious",
      month: date.getUTCMonth() + 1, day: date.getUTCDate(), year, dateKey: dateKey(date),
    });
  }

  const mothersDay = lastSundayOfMay(year);
  celebrations.push({
    id: "mothers-day", title: "Bonne fête des Mères",
    message: "À toutes les mamans, celles qui donnent la vie, accompagnent, éduquent et transmettent : LE GARROT vous célèbre et vous souhaite une merveilleuse fête des Mères.",
    category: "family", month: 5, day: mothersDay.getUTCDate(), year, dateKey: dateKey(mothersDay),
  });
  const fathersDay = nthWeekdayOfMonth(year, 6, 0, 3);
  celebrations.push({
    id: "fathers-day", title: "Bonne fête des Pères",
    message: "À tous les papas, pour leur présence, leurs efforts et les valeurs qu’ils transmettent : LE GARROT vous souhaite une très belle fête des Pères.",
    category: "family", month: 6, day: fathersDay.getUTCDate(), year, dateKey: dateKey(fathersDay),
  });

  celebrations.push(...islamicCelebrations(year));
  const christmas = celebrations.find((item) => item.id === "christmas");
  if (month === 12 && day >= 21 && day <= 25 && christmas) {
    return { ...christmas, month, day, dateKey: today };
  }
  return celebrations.find((item) => item.dateKey === today) ?? null;
}

function wasShown(key: string) {
  try { return window.sessionStorage.getItem(key) === "1"; } catch { return false; }
}
function markShown(key: string) {
  try { window.sessionStorage.setItem(key, "1"); } catch { /* Storage may be unavailable. */ }
}

const SeasonalCelebration = () => {
  const [campaign, setCampaign] = useState<ActiveCelebration | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const active = getCelebrationForToday();
    if (!active) return;
    setCampaign(active);
    const key = "legarrot-seasonal-" + active.year + "-" + active.id + "-v4";
    if (wasShown(key)) return;
    setOpen(true);
    const timer = window.setTimeout(() => {
      markShown(key);
      setOpen(false);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!campaign) return <style>{garrotSeasonalStyles}</style>;
  const key = "legarrot-seasonal-" + campaign.year + "-" + campaign.id + "-v4";
  const theme = campaign.month % 4;
  const collapse = () => {
    markShown(key);
    setOpen(false);
  };

  return (
    <>
      {!open && (
        <button type="button" className="garrot-seasonal-launcher" onClick={() => setOpen(true)} aria-label={"Afficher le message : " + campaign.title}>
          <span className="garrot-seasonal-launcher-icon"><Gift size={17} /></span>
          <span>{campaign.title}</span>
          <Sparkles size={14} className="garrot-seasonal-launcher-sparkle" />
        </button>
      )}
      {open && (
        <div className="garrot-seasonal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) collapse(); }}>
          <section className={"garrot-seasonal-card garrot-seasonal-theme-" + theme} role="dialog" aria-modal="true" aria-labelledby="garrot-seasonal-title">
            <button type="button" className="garrot-seasonal-close" onClick={collapse} aria-label="Fermer"><X size={19} /></button>
            <div className="garrot-seasonal-decoration" aria-hidden="true">
              {["✦", "❄", "✧", "❅", "✦", "❄"].map((symbol, index) => <span key={index} style={{ "--ornament-index": index } as CSSProperties}>{symbol}</span>)}
            </div>
            <div className="garrot-seasonal-emblem" aria-hidden="true"><Sparkles size={29} strokeWidth={1.5} /></div>
            <p className="garrot-seasonal-kicker">AGRICAPITAL</p>
            <h2 id="garrot-seasonal-title">{campaign.title}</h2>
            <div className="garrot-seasonal-rule" />
            <p className="garrot-seasonal-message">{campaign.message}</p>
            <p className="garrot-seasonal-signature">La solidarité nous unit.</p>
            <button type="button" className="garrot-seasonal-continue" onClick={collapse}>Continuer la visite</button>
          </section>
        </div>
      )}
    </>
  );
};

export default SeasonalCelebration;


export const SiteLayout = ({ children, chrome = true }: { children: ReactNode; chrome?: boolean }) => {
  const { pathname } = useLocation();
  useEffect(() => {
    const pages: Record<string, { title: string; description: string }> = {
      "/": { title: "LE GARROT 2.0 | Mutuelle d’assistance et de solidarité", description: "Découvrez la Mutuelle d’Assistance LE GARROT, ses prestations, ses conditions d’adhésion et son organisation en Côte d’Ivoire." },
      "/about": { title: "La mutuelle LE GARROT | Organisation et solidarité", description: "Découvrez l’organisation de LE GARROT, son fonctionnement et le cadre de solidarité entre ses membres." },
      "/services": { title: "Prestations et assistance | LE GARROT", description: "Consultez les prestations proposées par la Mutuelle d’Assistance LE GARROT et leurs conditions." },
      "/how": { title: "Comment fonctionne LE GARROT | Adhésion et prestations", description: "Comprenez les étapes d’adhésion, les règles de la mutuelle et le suivi des prestations LE GARROT." },
      "/faq": { title: "Questions fréquentes | Mutuelle LE GARROT", description: "Retrouvez les réponses aux questions sur l’adhésion, les cotisations, les prestations et le fonctionnement de LE GARROT." },
      "/sim": { title: "Simulateur d’adhésion | LE GARROT", description: "Estimez les frais d’adhésion et les échéances selon la composition de votre dossier." },
      "/contact": { title: "Contacter la Mutuelle LE GARROT", description: "Contactez la Mutuelle d’Assistance LE GARROT pour obtenir des informations sur ses prestations et l’adhésion." },
      "/join": { title: "Demande d’adhésion | Mutuelle LE GARROT", description: "Préparez et transmettez votre demande d’adhésion à la Mutuelle d’Assistance LE GARROT." },
      "/actualites": { title: "Actualités | Mutuelle d’Assistance LE GARROT", description: "Suivez les actualités, communiqués et activités de la Mutuelle d’Assistance LE GARROT." }
    };
    const current = pages[pathname] ?? (pathname.startsWith("/actualites/") ? { title: "Actualité | LE GARROT 2.0", description: "Actualités et informations de la Mutuelle d’Assistance LE GARROT." } : pages["/"]);
    const canonical = "https://legarrot.agricapital.ci" + (pathname === "/" ? "/" : pathname.replace(/\/$/, ""));
    document.title = current.title;
    const setMeta = (selector: string, value: string) => document.querySelector<HTMLMetaElement>(selector)?.setAttribute("content", value);
    setMeta('meta[name="description"]', current.description);
    setMeta('meta[property="og:title"]', current.title);
    setMeta('meta[property="og:description"]', current.description);
    setMeta('meta[property="og:url"]', canonical);
    setMeta('meta[name="twitter:title"]', current.title);
    setMeta('meta[name="twitter:description"]', current.description);
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = document.createElement("link"); link.rel = "canonical"; document.head.appendChild(link); }
    link.href = canonical;
  }, [pathname]);
  const appAccess = APP_ACCESS_PATHS.has(pathname);
  const publicChrome = chrome && !appAccess;
  return (
    <div className="flex min-h-screen flex-col bg-white">
      {publicChrome && <SiteHeader />}
      <main className="min-w-0 flex-1">{children}</main>
      {appAccess && <AppAccessFooter />}
      {publicChrome && <><SiteFooter /><WhatsAppButton /><Garrot /><SeasonalCelebration /></>}
    </div>
  );
};

export const PageTitre = ({ titre, sous }: { titre: string; sous?: string }) => (
  <section className="relative overflow-hidden bg-[#10275a] text-white">
    <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-white/[.06] to-transparent" />
    <div className="container relative py-9 sm:py-11 md:py-13">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-400">Mutuelle d’Assistance LE GARROT</p>
      <h1 className="mt-4 max-w-4xl text-balance text-3xl font-extrabold leading-tight sm:text-4xl md:text-[2.75rem]">{titre}</h1>
      {sous && <p className="mt-3 max-w-3xl text-sm leading-6 text-white/75 sm:text-base sm:leading-7">{sous}</p>}
    </div>
  </section>
);

export const PageSections = ({ links }: { links: { id: string; label: string }[] }) => (
  <nav aria-label="Sections de la page" className="border-b border-slate-200 bg-white">
    <div className="container flex gap-2 overflow-x-auto py-3">
      {links.map(link => <a key={link.id} href={`#${link.id}`} className="shrink-0 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-orange-400 hover:text-[#10275a]">{link.label}</a>)}
    </div>
  </nav>
);
