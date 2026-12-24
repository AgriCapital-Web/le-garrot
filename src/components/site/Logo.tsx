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
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--1">✿</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--2">✦</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--3">❀</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--4">✧</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--5">✽</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--6">✺</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--7">❋</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--8">✼</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--9">✧</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--10">✿</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--11">✦</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--12">❀</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--13">✽</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--14">✺</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--15">❋</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--16">✧</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--17">·</span>
          <span className="garrot-logo-motion__particle garrot-logo-motion__particle--18">•</span>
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
