import { useEffect, useRef } from "react";
import QrScanner from "qr-scanner";
import { X } from "lucide-react";
export default function MemberScanner({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (value: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onResultRef = useRef(onResult); onResultRef.current = onResult;
  useEffect(() => {
    if (!open || !videoRef.current) return;
    const scanner = new QrScanner(videoRef.current, (result) => { const value = typeof result === "string" ? result : result.data; scanner.stop(); onResultRef.current(value); }, { preferredCamera: "environment", highlightScanRegion: true, highlightCodeOutline: true });
    void scanner.start().catch(() => onResultRef.current("CAMERA_UNAVAILABLE"));
    return () => { scanner.stop(); scanner.destroy(); };
  }, [open]);
  if (!open) return null;
  return <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4"><div className="w-full max-w-lg rounded-2xl bg-card p-4 shadow-2xl"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Scanner un adhérent</h2><button onClick={onClose} aria-label="Fermer"><X /></button></div><video ref={videoRef} className="aspect-video w-full rounded-xl bg-black object-cover" muted playsInline /></div></div>;
}
