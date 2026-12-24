import { AnimatedGarrotLogo } from "./components/app/AnimatedGarrotLogo";
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const STARTUP_RECOVERY_KEY = "le-garrot:startup-recovery:v1";
let startupRecoveryInProgress = false;

function estErreurChargementRessource(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading chunk [\\d]+ failed|chunkloaderror|unable to preload css|failed to load module script/i.test(message);
}

async function viderCacheApplication() {
  if (typeof caches === "undefined") return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key.startsWith("le-garrot-")).map((key) => caches.delete(key)));
}

function recupererDemarrage(force = false) {
  if (startupRecoveryInProgress) return;
  try {
    if (!force && window.sessionStorage.getItem(STARTUP_RECOVERY_KEY) === "1") return;
    window.sessionStorage.setItem(STARTUP_RECOVERY_KEY, "1");
  } catch {
    if (!force && startupRecoveryInProgress) return;
  }
  startupRecoveryInProgress = true;
  void viderCacheApplication().catch((error) => {
    console.warn("[LE GARROT] Nettoyage du cache de démarrage impossible", error);
  }).finally(() => window.location.reload());
}

window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  console.error("[LE GARROT] Échec du chargement d’un module de la version courante", event);
  recupererDemarrage();
});

type BoundaryState = { failed: boolean; message?: string };
class StartupBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false };
  static getDerivedStateFromError(error: Error): BoundaryState {
    return { failed: true, message: error?.message || "Erreur inconnue au démarrage." };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[LE GARROT] Erreur de démarrage de l’application", error, info);
    if (estErreurChargementRessource(error)) recupererDemarrage();
  }
  render() {
    if (this.state.failed) return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10"><section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-xl"><AnimatedGarrotLogo className="mx-auto mb-5 h-16 w-16 object-contain" /><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">LE GARROT · 2.0</p><h1 className="mt-3 text-2xl font-extrabold text-[#10275a]">L’application n’a pas pu s’ouvrir.</h1><p className="mt-3 text-sm leading-6 text-slate-600">Le chargement a rencontré une erreur. Le cache de l’application peut être en cours de réparation. Réessayez après quelques secondes.</p>{this.state.message && <details className="mt-4 text-left"><summary className="cursor-pointer text-xs font-semibold text-slate-500">Détail technique</summary><pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-[10px] text-slate-500">{this.state.message}</pre></details>}<button type="button" onClick={() => recupererDemarrage(true)} className="mt-6 rounded-xl bg-[#10275a] px-5 py-3 text-sm font-bold text-white">Réparer et réessayer</button></section></main>;
    return this.props.children;
  }
}

function StartupRecoveryReset() {
  useEffect(() => {
    try { window.sessionStorage.removeItem(STARTUP_RECOVERY_KEY); } catch { /* stockage privé ou désactivé */ }
    startupRecoveryInProgress = false;
  }, []);
  return null;
}
function StartupSplash() {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const id = window.setTimeout(() => setVisible(false), 1100); return () => window.clearTimeout(id); }, []);
  if (!visible) return null;
  return <div className="garrot-startup-splash" role="status" aria-label="Ouverture de LE GARROT"><AnimatedGarrotLogo className="h-full w-full object-contain" /></div>;
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<StartupBoundary><><App /><StartupSplash /><StartupRecoveryReset /></></StartupBoundary>);
if ("serviceWorker" in navigator) {
  let rechargementEnCours = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (rechargementEnCours) return;
    rechargementEnCours = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    }).then((registration) => {
      const verifierMiseAJour = () => {
        void registration.update().catch((error) => {
          console.warn("[LE GARROT] Vérification de mise à jour impossible", error);
        });
        registration.waiting?.postMessage({ type: "SKIP_WAITING" });
      };

      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            worker.postMessage({ type: "SKIP_WAITING" });
          }
        });
      });

      verifierMiseAJour();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") verifierMiseAJour();
      });
      window.addEventListener("online", verifierMiseAJour);
      const verificationPeriodique = window.setInterval(verifierMiseAJour, 60 * 1000);
      window.addEventListener("pagehide", () => window.clearInterval(verificationPeriodique), { once: true });
    }).catch((error) => console.warn("[LE GARROT] Service worker indisponible", error));
  }, { once: true });
}
