import { useState } from "react";

const LOGO_PUBLIC = "/logo-le-garrot.png";

export const Logo = ({ className = "h-12" }: { className?: string }) => {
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
    <img
      src={LOGO_PUBLIC}
      alt="Mutuelle d'Assistance LE GARROT"
      className={`${className} w-auto object-contain`}
      loading="eager"
      decoding="async"
      onError={() => setBroken(true)}
    />
  );
};
