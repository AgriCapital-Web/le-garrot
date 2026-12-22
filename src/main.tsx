import { AnimatedGarrotLogo } from "./components/app/AnimatedGarrotLogo";
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

type BoundaryState = { failed: boolean };
class StartupBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("[LE GARROT] Erreur de démarrage de l’application", error, info); }
  render() {
    if (this.state.failed) return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10"><section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-xl"><AnimatedGarrotLogo className="mx-auto mb-5 h-16 w-16 object-contain" /><p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-600">LE GARROT · 2.0</p><h1 className="mt-3 text-2xl font-extrabold text-[#10275a]">L’application n’a pas pu s’ouvrir.</h1><p className="mt-3 text-sm leading-6 text-slate-600">Un problème temporaire a interrompu le chargement. Actualisez la page pour relancer l’application.</p><button type="button" onClick={() => window.location.reload()} className="mt-6 rounded-xl bg-[#10275a] px-5 py-3 text-sm font-bold text-white">Réessayer</button></section></main>;
    return this.props.children;
  }
}
function StartupSplash() {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const id = window.setTimeout(() => setVisible(false), 1100); return () => window.clearTimeout(id); }, []);
  if (!visible) return null;
  return <div className="garrot-startup-splash" role="status" aria-label="Ouverture de LE GARROT"><AnimatedGarrotLogo className="h-full w-full object-contain" /></div>;
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<StartupBoundary><><App /><StartupSplash /></></StartupBoundary>);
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
