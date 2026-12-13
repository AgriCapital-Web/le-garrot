const LOGO_PUBLIC = "/LOGO%20LE%20GARROT.png";

export const Logo = ({ className = "h-12" }: { className?: string }) => (
  <img
    src={LOGO_PUBLIC}
    alt="Mutuelle d'Assistance LE GARROT"
    className={`${className} w-auto`}
    loading="eager"
    decoding="async"
  />
);
