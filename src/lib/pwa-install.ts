type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<InstallChoice> };
type PermissionResult = NotificationPermission | "indisponible";
type InstalledAppNavigator = Navigator & { getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; id?: string; url?: string }>> };

const INSTALLED_KEY = "le-garrot:pwa-installed:v1";
const DISMISSED_KEY = "le-garrot:pwa-install-dismissed:v1";
let deferredPrompt: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function storageRead(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function storageWrite(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* stockage privé ou désactivé */ }
}
function markInstalled() {
  const alreadyInstalled = installed || storageRead(INSTALLED_KEY) === "1";
  installed = true;
  deferredPrompt = null;
  storageWrite(INSTALLED_KEY, "1");
  if (!alreadyInstalled) notify();
}
export function isPwaStandalone() {
  if (typeof window === "undefined") return false;
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || iosStandalone;
}
export function isIOSDevice() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
export function isPwaInstalled() {
  return installed || isPwaStandalone() || storageRead(INSTALLED_KEY) === "1";
}
export function isPwaInstallAvailable() {
  return Boolean(deferredPrompt) && !isPwaInstalled();
}
export function hasRecentlyDismissedInstall() {
  const value = Number(storageRead(DISMISSED_KEY) || 0);
  return Number.isFinite(value) && value > 0 && Date.now() - value < 30 * 24 * 60 * 60 * 1000;
}
export function dismissPwaInstall() {
  storageWrite(DISMISSED_KEY, String(Date.now()));
  notify();
}
export function subscribePwaInstall(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export async function verifierInstallationPwa() {
  if (isPwaStandalone() || storageRead(INSTALLED_KEY) === "1") {
    markInstalled();
    return true;
  }
  try {
    const apps = await (navigator as InstalledAppNavigator).getInstalledRelatedApps?.();
    if (apps && apps.length > 0) {
      markInstalled();
      return true;
    }
  } catch {
    // API non disponible sur tous les navigateurs.
  }
  return isPwaInstalled();
}
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    if (isPwaInstalled()) return;
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", markInstalled);
  window.addEventListener("pageshow", () => { if (isPwaStandalone()) markInstalled(); });
}

export async function installerEtDemanderNotifications(): Promise<{ outcome: "accepted" | "dismissed" | "unavailable"; permission: PermissionResult }> {
  const prompt = deferredPrompt;
  let permissionPromise: Promise<PermissionResult>;
  if (typeof window === "undefined" || !("Notification" in window)) {
    permissionPromise = Promise.resolve("indisponible");
  } else if (Notification.permission === "default") {
    permissionPromise = Notification.requestPermission();
  } else {
    permissionPromise = Promise.resolve(Notification.permission);
  }
  // Les deux demandes sont lancées dans le même geste utilisateur.
  const installPromise = prompt
    ? (async () => { await prompt.prompt(); return prompt.userChoice; })()
    : Promise.resolve(null);
  const [permission, choice] = await Promise.all([permissionPromise, installPromise]);
  if (choice?.outcome === "accepted") markInstalled();
  else notify();
  return { outcome: choice?.outcome ?? "unavailable", permission };
}
export async function demanderNotificationsApresInstallation(): Promise<PermissionResult> {
  if (typeof window === "undefined" || !("Notification" in window)) return "indisponible";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}
