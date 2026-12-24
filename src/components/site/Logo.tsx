import { useState } from "react";

const LOGO_PUBLIC = "/logo-le-garrot.png";

export const Logo = ({ className = "h-12", animate = false }: { className?: string; animate?: boolean }) => {
  const [broken, setBroken] = useState(false);

  if (broken) {
    return (
      <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-wide text-primary ${className}`} role="img" aria-label="LE GARROT">
        <span className="grid aspect-square h-full place-items-center rounded-full border-2 border-current text-[0.72em]">G</span>
        LE GARROT
      </span>
    );
  }

  return (
    <span className={animate ? "garrot-logo-motion" : "inline-flex max-w-full items-center justify-center"}>
      {animate && (
        <span className="garrot-logo-motion__decor" aria-hidden="true">
          <span className="garrot-logo-motion__flower garrot-logo-motion__flower--one">✿</span>
          <span className="garrot-logo-motion__flower garrot-logo-motion__flower--two">✦</span>
          <span className="garrot-logo-motion__flower garrot-logo-motion__flower--three">❀</span>
          <span className="garrot-logo-motion__flower garrot-logo-motion__flower--four">✧</span>
        </span>
      )}
      <img
        src={LOGO_PUBLIC}
        alt="Mutuelle d'Assistance LE GARROT"
        className={`${className} w-auto max-w-full object-contain ${animate ? "garrot-logo-motion__image" : ""}`}
        loading="eager"
        decoding="async"
        onError={() => setBroken(true)}
      />
    </span>
  );
};
