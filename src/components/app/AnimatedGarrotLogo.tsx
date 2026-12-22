import { useEffect, useRef } from "react";

type AnimatedGarrotLogoProps = {
  className?: string;
};

/**
 * Logo animé partagé : autoplay muet, boucle et lecture en ligne.
 * Le poster statique reste visible si le navigateur interdit la lecture automatique.
 */
export function AnimatedGarrotLogo({ className = "" }: AnimatedGarrotLogoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;

    const play = () => {
      if (disposed || document.visibilityState !== "visible") return;
      video.muted = true;
      video.defaultMuted = true;
      video.autoplay = true;
      video.loop = true;
      video.playsInline = true;
      const attempt = video.play();
      if (attempt && typeof attempt.catch === "function") {
        void attempt.catch(() => {
          // Le poster du logo reste affiché lorsque l'autoplay est bloqué.
        });
      }
    };
    const resume = () => {
      if (document.visibilityState === "visible") play();
    };

    video.addEventListener("loadedmetadata", play);
    video.addEventListener("loadeddata", play);
    video.addEventListener("canplay", play);
    video.addEventListener("pause", play);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", play);
    video.load();
    play();

    return () => {
      disposed = true;
      video.removeEventListener("loadedmetadata", play);
      video.removeEventListener("loadeddata", play);
      video.removeEventListener("canplay", play);
      video.removeEventListener("pause", play);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", play);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster="/logo-le-garrot.png"
      aria-label="Logo animé de la Mutuelle d’Assistance LE GARROT"
      className={className}
      style={{ display: "block", width: "3rem", height: "3rem", maxWidth: "100%", flexShrink: 0, objectFit: "contain" }}
    >
      <source src="/816921794_1797417111897304.mp4" type="video/mp4" />
    </video>
  );
}
