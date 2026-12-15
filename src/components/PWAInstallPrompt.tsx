import { useEffect, useState } from "react";
import { BellRing, Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  demanderNotificationsApresInstallation,
  dismissPwaInstall,
  hasRecentlyDismissedInstall,
  installerEtDemanderNotifications,
  isIOSDevice,
  isPwaInstallAvailable,
  isPwaInstalled,
  subscribePwaInstall,
  verifierInstallationPwa,
} from "@/lib/pwa-install";

export default function PWAInstallPrompt() {
  const [open, setOpen] = useState(false);
  const [ios, setIos] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [installed, setInstalled] = useState(false);
  const [notificationDismissed, setNotificationDismissed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "indisponible">(
    typeof Notification === "undefined" ? "indisponible" : Notification.permission,
  );

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const alreadyInstalled = await verifierInstallationPwa();
      if (!active) return;
      setInstalled(alreadyInstalled);
      setIos(isIOSDevice());
      if (alreadyInstalled) { setOpen(false); return; }
      if (!hasRecentlyDismissedInstall() && (isPwaInstallAvailable() || isIOSDevice())) setOpen(true);
    };
    const unsubscribe = subscribePwaInstall(() => { void refresh(); });
    const onVisibility = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);
    void refresh();
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const installer = async () => {
    if (ios && isPwaInstalled()) {
      const result = await demanderNotificationsApresInstallation();
      setPermission(result);
      setMessage(result === "granted" ? "Les notifications sont autorisées sur cet appareil." : "L’autorisation des notifications n’a pas été accordée.");
      return;
    }
    if (ios) return;
    setWorking(true);
    setMessage("");
    try {
      const result = await installerEtDemanderNotifications();
      setPermission(result.permission);
      if (result.outcome === "accepted") {
        setInstalled(true);
        setOpen(false);
      } else if (result.outcome === "dismissed") {
        setMessage("Installation non confirmée. Vous pourrez réessayer plus tard.");
      } else {
        setMessage("Ce navigateur ne propose pas l’installation automatique. Utilisez son menu : « Installer l’application » ou « Ajouter à l’écran d’accueil ».");
      }
    } catch {
      setMessage("L’installation n’a pas abouti. Réessayez depuis le menu de votre navigateur.");
    } finally { setWorking(false); }
  };

  const fermer = () => { dismissPwaInstall(); setOpen(false); setNotificationDismissed(true); };
  if (installed && permission === "granted") return null;
  if (!open && !(installed && permission === "default" && !notificationDismissed)) return null;

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-[3px]" role="presentation">
    <section role="dialog" aria-modal="true" aria-labelledby="pwa-title" className="relative w-full max-w-[370px] overflow-hidden rounded-[28px] border border-white/70 bg-white p-6 text-center shadow-[0_24px_80px_rgba(15,23,42,.28)]">
      <button type="button" onClick={fermer} aria-label="Fermer" className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#10275a] shadow-lg shadow-blue-950/15"><img src="/pwa-icon-192.png" alt="" className="h-12 w-12 object-contain" /></div>
      {installed ? <>
        <p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-orange-600">LE GARROT · 1.0.7</p>
        <h2 id="pwa-title" className="mt-2 text-xl font-extrabold text-[#10275a]">Activer les notifications</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">L’application est installée. Autorisez les notifications pour recevoir les alertes sur cet appareil.</p>
        <Button className="mt-5 w-full rounded-xl bg-[#10275a] py-5" onClick={() => void installer()}><BellRing className="mr-2 h-4 w-4" />Activer les notifications</Button>
        {message && <p role="status" className="mt-3 text-xs leading-5 text-slate-500">{message}</p>}
        <button type="button" onClick={fermer} className="mt-3 text-sm font-semibold text-slate-500">Plus tard</button>
      </> : <>
        <p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-orange-600">Accès rapide</p>
        <h2 id="pwa-title" className="mt-2 text-2xl font-extrabold tracking-tight text-[#10275a]">Installer LE GARROT</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Retrouvez la mutuelle directement depuis l’écran d’accueil de votre appareil.</p>
        {ios ? <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-left text-sm leading-6 text-slate-700">
          <p className="flex items-center gap-2 font-bold text-[#10275a]"><Smartphone className="h-4 w-4 text-orange-600" /> Sur iPhone ou iPad</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5"><li>Appuyez sur le bouton Partager.</li><li>Choisissez « Sur l’écran d’accueil ».</li><li>Validez, puis ouvrez LE GARROT depuis son icône.</li></ol>
          <p className="mt-3 text-xs text-slate-500">Les notifications pourront être autorisées depuis l’application installée.</p>
        </div> : <p className="mt-3 text-xs leading-5 text-slate-500">L’installation et la demande d’autorisation des notifications sont lancées ensemble lorsque le navigateur le permet.</p>}
        {ios ? <Button className="mt-5 w-full rounded-xl bg-[#10275a] py-5" onClick={fermer}>J’ai compris</Button> : <Button className="mt-5 w-full rounded-xl bg-[#10275a] py-5" disabled={working} onClick={() => void installer()}>{working ? "Ouverture des demandes…" : <><Download className="mr-2 h-4 w-4" />Installer et activer les alertes</>}</Button>}
        {message && <p role="status" className="mt-3 text-xs leading-5 text-slate-500">{message}</p>}
        <button type="button" onClick={fermer} className="mt-3 text-sm font-semibold text-slate-500">Plus tard</button>
      </>}
    </section>
  </div>;
}
