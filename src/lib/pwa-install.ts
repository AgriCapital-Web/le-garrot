type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<InstallChoice> };
let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); deferredPrompt = event as InstallPromptEvent; notify(); });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; notify(); });
}
export const isPwaInstallAvailable = () => Boolean(deferredPrompt);
export function subscribePwaInstall(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export async function promptPwaInstall() {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  await prompt.prompt();
  const choice = await prompt.userChoice;
  if (choice.outcome === "accepted") deferredPrompt = null;
  notify();
  return choice.outcome;
}
