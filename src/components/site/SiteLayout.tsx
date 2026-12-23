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



const garrotSeasonalStyles = `.garrot-seasonal-overlay{position:fixed;inset:0;z-index:120;display:grid;place-items:center;width:100%;height:100%;max-height:100dvh;overflow-y:auto;overscroll-behavior:contain;padding:clamp(14px,3vw,28px);background:rgba(7,18,38,.42);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);pointer-events:auto;animation:seasonalBackdropIn .32s ease both}
.garrot-seasonal-card{--brand-blue:#10275a;position:relative;isolation:isolate;width:min(460px,100%);max-height:min(760px,calc(100dvh - 28px));overflow:hidden;overflow-y:auto;overscroll-behavior:contain;padding:clamp(22px,4vw,34px) clamp(18px,4vw,30px) 24px;border:1px solid rgba(255,255,255,.92);border-radius:26px;color:#173b29;text-align:center;background:linear-gradient(155deg,#fff 0%,#fbfcff 100%);box-shadow:0 28px 90px rgba(0,0,0,.32),0 4px 18px rgba(16,39,90,.12);pointer-events:auto;animation:seasonalModalIn .52s cubic-bezier(.16,1,.3,1) both}
.garrot-seasonal-video{position:absolute;z-index:-2;inset:0;width:100%;height:100%;object-fit:cover;opacity:.13}
.garrot-seasonal-video-shade{position:absolute;z-index:-1;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.82),rgba(255,255,255,.96) 58%,#fff)}
.garrot-seasonal-close{position:absolute;z-index:5;top:12px;right:12px;display:grid;width:38px;height:38px;place-items:center;border:1px solid rgba(16,39,90,.12);border-radius:50%;color:#10275a;background:rgba(255,255,255,.9);box-shadow:0 3px 12px rgba(16,39,90,.08);transition:background .2s,transform .25s,box-shadow .2s}
.garrot-seasonal-close:hover{background:#edf2f9;transform:rotate(90deg) scale(1.06);box-shadow:0 5px 16px rgba(16,39,90,.15)}
.garrot-seasonal-decoration{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.garrot-seasonal-decoration span{position:absolute;top:-10%;left:calc(12% + var(--ornament-index)*22%);color:#e97924;font-size:clamp(16px,3vw,24px);opacity:0;animation:seasonalFloat 5.8s ease-in-out infinite;animation-delay:calc(var(--ornament-index)*-.9s)}
.garrot-seasonal-brand{position:relative;display:flex;justify-content:center;align-items:center;margin:0 auto 15px}
.garrot-seasonal-brand img{display:block;width:auto;height:clamp(46px,8vw,62px);max-width:min(68%,240px);object-fit:contain;filter:drop-shadow(0 3px 7px rgba(16,39,90,.08))}
.garrot-seasonal-kicker{position:relative;margin:0 0 9px;color:#10275a;font-size:.64rem;font-weight:850;letter-spacing:.16em;text-transform:uppercase}
.garrot-seasonal-card h2{position:relative;margin:0 auto;max-width:100%;color:#10275a;font-family:inherit;font-size:clamp(1.65rem,5.8vw,2.45rem);font-weight:900;line-height:1.1;letter-spacing:-.045em;text-wrap:balance;overflow-wrap:anywhere}
.garrot-seasonal-rule{position:relative;width:58px;height:4px;margin:16px auto;background:linear-gradient(90deg,#f28a2e,#f6bd65);border-radius:8px;box-shadow:0 2px 8px rgba(242,138,46,.2)}
.garrot-seasonal-message{position:relative;max-width:390px;margin:0 auto;color:#405066;font-size:clamp(.88rem,2.5vw,.98rem);line-height:1.65;overflow-wrap:anywhere}
.garrot-seasonal-signature{position:relative;margin:16px 0 20px;color:#10275a;font-size:.74rem;font-weight:850;letter-spacing:.035em}
.garrot-seasonal-continue{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:44px;max-width:100%;padding:11px 24px;border:1px solid #10275a;border-radius:999px;color:#fff;background:linear-gradient(135deg,#183b79,#10275a);font-size:.84rem;font-weight:850;transition:background .2s,transform .2s,box-shadow .2s;box-shadow:0 7px 20px rgba(16,39,90,.22)}
.garrot-seasonal-continue:hover{background:#0b1c42;transform:translateY(-2px);box-shadow:0 11px 26px rgba(16,39,90,.28)}
.garrot-seasonal-launcher{position:fixed;right:16px;top:auto;bottom:calc(9rem + env(safe-area-inset-bottom));z-index:80;display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:.55rem;width:auto;max-width:min(310px,calc(100vw - 24px));min-height:42px;padding:.48rem .9rem;border:1px solid rgba(16,39,90,.16);border-radius:999px;color:#10275a;background:rgba(255,255,255,.97);box-shadow:0 8px 26px rgba(5,20,42,.18);font-size:.78rem;font-weight:850;transition:transform .22s ease,background .2s,box-shadow .2s;animation:seasonalPillIn .42s cubic-bezier(.16,1,.3,1) both}
.garrot-seasonal-launcher:hover,.garrot-seasonal-launcher:focus-visible{transform:translateY(-3px);background:#fff;box-shadow:0 13px 32px rgba(5,20,42,.23);outline-offset:3px}
.garrot-seasonal-launcher-icon{display:grid;flex:0 0 29px;width:29px;height:29px;place-items:center;border-radius:50%;color:#fff;background:linear-gradient(135deg,#183b79,#10275a)}
.garrot-seasonal-launcher>span:nth-child(2){display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.garrot-seasonal-launcher-sparkle{flex:0 0 auto;color:#e97924}
.garrot-seasonal-theme-new-year .garrot-seasonal-card{border:1px solid rgba(220,169,72,.72);background:radial-gradient(circle at 50% 0%,#fff5dc 0,#fff 66%);box-shadow:0 28px 90px rgba(16,39,90,.3)}
.garrot-seasonal-theme-new-year .garrot-seasonal-kicker{color:#a46b13}
.garrot-seasonal-theme-new-year .garrot-seasonal-card h2{color:#10275a}
.garrot-seasonal-theme-new-year .garrot-seasonal-rule{background:linear-gradient(90deg,#d6a33e,#f6d88c);width:82px;height:4px}
.garrot-seasonal-theme-ramadan .garrot-seasonal-card,.garrot-seasonal-theme-christian-lent .garrot-seasonal-card{background:radial-gradient(circle at 50% 0%,#eaf1ff 0,#fff 68%);border-color:#d6e0f0}
.garrot-seasonal-theme-eid .garrot-seasonal-card{background:radial-gradient(circle at 50% 0%,#e5f7ed 0,#fff 68%);border-color:#c5e8d2}
.garrot-seasonal-theme-christmas .garrot-seasonal-card{background:radial-gradient(circle at 50% 0%,#fff0ef 0,#fff 68%);border-color:#efd0ce}
@keyframes seasonalBackdropIn{from{opacity:0}to{opacity:1}}
@keyframes seasonalModalIn{from{opacity:0;transform:translateY(22px) scale(.94);filter:blur(5px)}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}
@keyframes seasonalPillIn{from{opacity:0;transform:translateY(12px) scale(.92)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes seasonalFloat{0%{transform:translate3d(0,-8px,0) rotate(0);opacity:0}20%,75%{opacity:.55}100%{transform:translate3d(16px,430px,0) rotate(180deg);opacity:0}}
@media(max-width:560px){.garrot-seasonal-overlay{padding:12px}.garrot-seasonal-card{width:min(420px,100%);max-height:calc(100dvh - 24px);padding:22px 17px 18px;border-radius:22px}.garrot-seasonal-close{top:9px;right:9px;width:34px;height:34px}.garrot-seasonal-brand{margin-bottom:11px}.garrot-seasonal-brand img{height:46px}.garrot-seasonal-kicker{font-size:.57rem;letter-spacing:.12em;padding:0 20px}.garrot-seasonal-card h2{font-size:clamp(1.55rem,7vw,2rem)}.garrot-seasonal-message{font-size:.88rem;line-height:1.55}.garrot-seasonal-signature{margin:12px 0 16px}.garrot-seasonal-launcher{right:10px;bottom:calc(9rem + env(safe-area-inset-bottom));min-height:40px;max-width:calc(100vw - 20px);padding:.45rem .75rem;font-size:.72rem}}
@media(max-height:620px){.garrot-seasonal-card{padding-top:16px;padding-bottom:14px}.garrot-seasonal-brand{margin-bottom:8px}.garrot-seasonal-brand img{height:38px}.garrot-seasonal-signature{margin:10px 0 12px}}
@media(prefers-reduced-motion:reduce){.garrot-seasonal-overlay,.garrot-seasonal-card,.garrot-seasonal-decoration span,.garrot-seasonal-launcher{animation:none!important;transition:none!important}.garrot-seasonal-decoration{display:none}}`;

type Celebration = {
  id: string;
  title: string;
  message: string;
  category: "civil" | "religious" | "family" | "international" | "commercial";
  month: number;
  day: number;
  startOffsetDays?: number;
};

type ActiveCelebration = Celebration & { year: number; dateKey: string };

const fixedCelebrations: Celebration[] = [
  { id: "new-year", title: "Bonne année", message: "Que cette nouvelle année ouvre la voie à de belles réalisations, à la santé et à la prospérité. Merci de faire vivre la solidarité avec LE GARROT.", category: "civil", month: 1, day: 1 },
  { id: "new-years-eve", title: "Bonne soirée du réveillon", message: "À l’approche de la nouvelle année, toute l’équipe LE GARROT vous souhaite un réveillon chaleureux, rempli de paix et de beaux moments de partage.", category: "civil", month: 12, day: 31 },
  { id: "world-cancer-day", title: "Journée mondiale contre le cancer", message: "Unissons nos pensées et nos efforts pour la prévention, le dépistage et le soutien aux personnes touchées par le cancer.", category: "international", month: 2, day: 4 },
  { id: "francophonie-day", title: "Journée internationale de la Francophonie", message: "Célébrons la richesse de la langue française, la diversité de nos cultures et les liens qui nous rassemblent.", category: "international", month: 3, day: 20 },
  { id: "earth-day", title: "Journée mondiale de la Terre", message: "Notre planète est un patrimoine commun. Préservons-la aujourd’hui pour les générations de demain.", category: "international", month: 4, day: 22 },
  { id: "mothers-day-africa", title: "Journée internationale des familles", message: "La famille est un espace essentiel de solidarité, de transmission et de soutien. Bonne célébration à toutes les familles.", category: "family", month: 5, day: 15 },
  { id: "world-refugee-day", title: "Journée mondiale des réfugiés", message: "Pensons aux personnes contraintes de quitter leur foyer et réaffirmons l’importance de l’accueil, de la dignité et de la solidarité.", category: "international", month: 6, day: 20 },
  { id: "youth-day", title: "Journée internationale de la jeunesse", message: "La jeunesse porte les idées, l’énergie et les initiatives qui façonnent demain. Encourageons son engagement et ses talents.", category: "international", month: 8, day: 12 },
  { id: "literacy-day", title: "Journée internationale de l’alphabétisation", message: "L’accès à la lecture, à l’écriture et au savoir ouvre des possibilités et renforce l’autonomie de chacun.", category: "international", month: 9, day: 8 },
  { id: "teachers-day", title: "Journée mondiale des enseignants", message: "Hommage à celles et ceux qui transmettent le savoir, éveillent les talents et contribuent à construire l’avenir.", category: "international", month: 10, day: 5 },
  { id: "food-day", title: "Journée mondiale de l’alimentation", message: "L’alimentation, la sécurité alimentaire et la solidarité sont des enjeux essentiels pour nos communautés et les générations futures.", category: "international", month: 10, day: 16 },
  { id: "un-day", title: "Journée des Nations Unies", message: "Célébrons la coopération, le dialogue et les efforts communs en faveur de la paix et du développement.", category: "international", month: 10, day: 24 },
  { id: "child-rights-day", title: "Journée mondiale de l’enfance", message: "Protéger les droits, la dignité et l’avenir de chaque enfant est une responsabilité collective.", category: "international", month: 11, day: 20 },
  { id: "aids-day", title: "Journée mondiale de lutte contre le sida", message: "Renforçons la prévention, l’information, le dépistage et la solidarité envers toutes les personnes concernées.", category: "international", month: 12, day: 1 },
  { id: "human-rights-day", title: "Journée des droits de l’homme", message: "La dignité, l’égalité et les droits fondamentaux de chaque personne méritent d’être respectés et protégés.", category: "international", month: 12, day: 10 },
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
  { id: "christmas", title: "Joyeux Noël", message: "Que cette fête apporte paix, joie et espérance à vos familles. Toute l’équipe LE GARROT vous souhaite un merveilleux Noël.", category: "religious", month: 12, day: 25, startOffsetDays: 4 },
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

type ScheduledCampaign = {
  campaign: ActiveCelebration;
  startsAt: number;
  endsAt: number;
};

function abidjanDateTime(year: number, month: number, day: number, hour: number, minute = 0) {
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0);
}

function scheduleCampaign(
  year: number,
  id: string,
  title: string,
  message: string,
  category: Celebration["category"],
  startDate: Date,
  endDate: Date,
  startHour = 1,
  endHour = 23,
  endMinute = 59,
): ScheduledCampaign {
  const startsAt = abidjanDateTime(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, startDate.getUTCDate(), startHour);
  const endsAt = abidjanDateTime(endDate.getUTCFullYear(), endDate.getUTCMonth() + 1, endDate.getUTCDate(), endHour, endMinute);
  return {
    campaign: {
      id, title, message, category,
      month: startDate.getUTCMonth() + 1,
      day: startDate.getUTCDate(),
      year,
      dateKey: dateKey(startDate),
    },
    startsAt,
    endsAt,
  };
}

function getCelebrationForToday(): ActiveCelebration | null {
  const now = Date.now();
  const { year } = getCurrentAbidjanDate();
  const schedules: ScheduledCampaign[] = [];

  for (const targetYear of [year - 1, year, year + 1]) {
    const fixed = fixedCelebrations.filter((item) => item.id !== "new-year" && item.id !== "new-years-eve" && item.id !== "christmas");
    for (const item of fixed) {
      const day = utcDate(targetYear, item.month, item.day);
      schedules.push(scheduleCampaign(targetYear, item.id, item.title, item.message, item.category, day, day));
    }

    const christmas = utcDate(targetYear, 12, 25);
    schedules.push(scheduleCampaign(
      targetYear, "christmas", "Joyeux Noël",
      "Que cette fête apporte paix, joie et espérance à vos familles. Toute l’équipe LE GARROT vous souhaite un merveilleux Noël.",
      "religious", utcDate(targetYear, 12, 21), christmas, 1, 1, 0,
    ));

    // Nouvel An : message d'annonce, puis vœux distincts le 1er janvier.
    schedules.push(scheduleCampaign(
      targetYear, "new-year-announcement", "Le Nouvel An approche !",
      "Une nouvelle année se prépare. LE GARROT vous remercie pour votre confiance et vous souhaite de terminer l’année dans la paix, la joie et la solidarité. Rendez-vous le 1er janvier pour nos vœux.",
      "civil", utcDate(targetYear - 1, 12, 26), utcDate(targetYear - 1, 12, 31), 1, 23, 59,
    ));
    schedules.push(scheduleCampaign(
      targetYear, "new-year-wishes", "Bonne et heureuse année !",
      "Toute l’équipe de la Mutuelle d’Assistance LE GARROT vous présente ses meilleurs vœux. Que cette nouvelle année vous apporte santé, paix, réussite et prospérité. Merci de faire partie de notre communauté solidaire.",
      "civil", utcDate(targetYear, 1, 1), utcDate(targetYear, 1, 1), 1, 23, 59,
    ));

    const easter = easterSunday(targetYear);
    const easterStart = addDays(easter, -1);
    const easterEnd = addDays(easter, 1);
    schedules.push(scheduleCampaign(
      targetYear, "easter", "Joyeuses fêtes de Pâques",
      "Que Pâques soit pour chacun un temps d’espérance, de paix et de renouveau. Toute l’équipe LE GARROT vous souhaite de belles fêtes.",
      "religious", easterStart, easterEnd,
    ));

    // Carême chrétien : de mercredi des Cendres jusqu'au samedi précédant Pâques.
    const lentStart = addDays(easter, -46);
    const lentEnd = addDays(easter, -2);
    schedules.push(scheduleCampaign(
      targetYear, "christian-lent", "Bon temps de Carême",
      "Le temps du Carême est une invitation au recueillement, au partage, au pardon et à la solidarité. La Mutuelle LE GARROT souhaite un cheminement spirituel paisible à toutes celles et ceux qui l’observent.",
      "religious", lentStart, lentEnd,
    ));

    const ascension = addDays(easter, 39);
    const pentecost = addDays(easter, 49);
    for (const [id, title, message, date] of [
      ["ascension", "Bonne fête de l’Ascension", "LE GARROT souhaite une belle fête de l’Ascension à toutes celles et ceux qui la célèbrent.", ascension],
      ["pentecost", "Bonne fête de Pentecôte", "Que cette fête soit un moment de paix, de fraternité et de renouveau. Bonne Pentecôte à toutes et à tous.", pentecost],
      ["whit-monday", "Bon lundi de Pentecôte", "LE GARROT vous souhaite un agréable lundi de Pentecôte, dans la paix et le partage.", addDays(pentecost, 1)],
    ] as const) {
      schedules.push(scheduleCampaign(targetYear, id, title, message, "religious", date, date));
    }

    const mothersDay = lastSundayOfMay(targetYear);
    schedules.push(scheduleCampaign(targetYear, "mothers-day", "Bonne fête des Mères",
      "À toutes les mamans, celles qui donnent la vie, accompagnent, éduquent et transmettent : LE GARROT vous célèbre et vous souhaite une merveilleuse fête des Mères.",
      "family", mothersDay, mothersDay));
    const fathersDay = nthWeekdayOfMonth(targetYear, 6, 0, 3);
    schedules.push(scheduleCampaign(targetYear, "fathers-day", "Bonne fête des Pères",
      "À tous les papas, pour leur présence, leurs efforts et les valeurs qu’ils transmettent : LE GARROT vous souhaite une très belle fête des Pères.",
      "family", fathersDay, fathersDay));

    // Dates du calendrier hégirien : calculées pour chaque année, sans figer les dates grégoriennes.
    let ramadanStart: Date | null = null;
    let ramadanEnd: Date | null = null;
    let eidFitr: Date | null = null;
    let eidAdha: Date | null = null;
    for (let cursor = utcDate(targetYear, 1, 1); cursor <= utcDate(targetYear, 12, 31); cursor = addDays(cursor, 1)) {
      const islamic = islamicDateForGregorian(cursor);
      if (!islamic) continue;
      if (islamic.month === 9 && islamic.day === 1) ramadanStart = new Date(cursor);
      if (islamic.month === 10 && islamic.day === 1) {
        ramadanEnd = addDays(cursor, -1);
        eidFitr = new Date(cursor);
      }
      if (islamic.month === 12 && islamic.day === 10) eidAdha = new Date(cursor);
    }
    if (ramadanStart && ramadanEnd) {
      schedules.push(scheduleCampaign(
        targetYear, "ramadan", "Bon mois de Ramadan",
        "À l’occasion du mois béni de Ramadan, LE GARROT souhaite à toute la communauté musulmane un temps de foi, de patience, de partage et de solidarité. Que ce mois apporte paix et bénédictions à chaque famille.",
        "religious", ramadanStart, ramadanEnd,
      ));
    }
    if (eidFitr) {
      schedules.push(scheduleCampaign(
        targetYear, "eid-al-fitr", "Bonne fête de l’Aïd el-Fitr",
        "À l’occasion de l’Aïd el-Fitr, LE GARROT souhaite une excellente fête à toute la communauté musulmane. Paix, partage et fraternité à toutes les familles.",
        "religious", addDays(eidFitr, -1), addDays(eidFitr, 1),
      ));
    }
    if (eidAdha) {
      schedules.push(scheduleCampaign(
        targetYear, "eid-al-adha", "Bonne fête de la Tabaski",
        "À l’occasion de la Tabaski, LE GARROT adresse ses meilleurs vœux de paix, de partage et de solidarité à toute la communauté musulmane.",
        "religious", addDays(eidAdha, -1), addDays(eidAdha, 1),
      ));
    }
  }

  return schedules
    .filter((item) => now >= item.startsAt && now <= item.endsAt)
    .sort((a, b) => {
      const seasonalPriority = (id: string) => ["ramadan", "christian-lent"].includes(id) ? 2 : 0;
      return seasonalPriority(b.campaign.id) - seasonalPriority(a.campaign.id) || b.startsAt - a.startsAt;
    })[0]?.campaign ?? null;
}

function wasShown(key: string) {
  try { return window.sessionStorage.getItem(key) === "1"; } catch { return false; }
}
function markShown(key: string) {
  try { window.sessionStorage.setItem(key, "1"); } catch { /* Storage may be unavailable. */ }
}

export const SeasonalCelebration = () => {
  const [campaign, setCampaign] = useState<ActiveCelebration | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let openingTimer: number | undefined;
    let dismissalTimer: number | undefined;
    let pendingKey: string | undefined;
    const syncCelebration = () => {
      const active = getCelebrationForToday();
      if (!active) {
        setCampaign(null);
        return;
      }
      setCampaign(active);
      const key = "legarrot-seasonal-" + active.year + "-" + active.id + "-v8";
      if (wasShown(key) || pendingKey === key) return;
      if (openingTimer) window.clearTimeout(openingTimer);
      if (dismissalTimer) window.clearTimeout(dismissalTimer);
      pendingKey = key;
      openingTimer = window.setTimeout(() => {
        setOpen(true);
        openingTimer = undefined;
        dismissalTimer = window.setTimeout(() => {
          markShown(key);
          setOpen(false);
          dismissalTimer = undefined;
          pendingKey = undefined;
        }, 15000);
      }, 10000);
    };
    syncCelebration();
    const refresh = window.setInterval(syncCelebration, 15_000);
    return () => {
      window.clearInterval(refresh);
      if (openingTimer) window.clearTimeout(openingTimer);
      if (dismissalTimer) window.clearTimeout(dismissalTimer);
    };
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
  const key = "legarrot-seasonal-" + campaign.year + "-" + campaign.id + "-v8";
  const theme = campaign.id.startsWith("new-year") ? "new-year"
    : campaign.id === "christmas" ? "christmas"
    : campaign.id === "ramadan" ? "ramadan"
    : campaign.id === "christian-lent" ? "christian-lent"
    : campaign.id.startsWith("eid-") ? "eid"
    : "standard";
  const collapse = () => {
    markShown(key);
    setOpen(false);
  };

  return (
    <>
      {!open && (
        <button type="button" className="garrot-seasonal-launcher" onClick={() => setOpen(true)} aria-label={"Afficher le message : " + campaign.title} title={campaign.title}>
          <span className="garrot-seasonal-launcher-icon"><Gift size={17} /></span>
          <span>{campaign.title}</span>
          <Sparkles size={14} className="garrot-seasonal-launcher-sparkle" />
        </button>
      )}
      {open && (
        <div className="garrot-seasonal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) collapse(); }}>
          <section className={"garrot-seasonal-card garrot-seasonal-theme-" + theme} role="dialog" aria-modal="true" aria-labelledby="garrot-seasonal-title">
            <button type="button" className="garrot-seasonal-close" onClick={collapse} aria-label="Fermer"><X size={19} /></button>
            <video className="garrot-seasonal-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true">
              <source src="/816921794_1797417111897304.mp4" type="video/mp4" />
            </video>
            <div className="garrot-seasonal-video-shade" aria-hidden="true" />
            <div className="garrot-seasonal-decoration" aria-hidden="true">
              {["✦", "✧", "✦", "✧"].map((symbol, index) => <span key={index} style={{ "--ornament-index": index } as CSSProperties}>{symbol}</span>)}
            </div>
            <div className="garrot-seasonal-brand"><img src="/logo-le-garrot.png" alt="LE GARROT" /></div>
            <p className="garrot-seasonal-kicker">MUTUELLE D’ASSISTANCE LE GARROT · CÉLÉBRONS ENSEMBLE</p>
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
      {publicChrome && <><SiteFooter /><WhatsAppButton /><Garrot /></>}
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
