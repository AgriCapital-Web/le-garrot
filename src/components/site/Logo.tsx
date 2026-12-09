import logo from "@/assets/logo-le-garrot-v2.png.asset.json";
export const Logo = ({ className = "h-12" }: { className?: string }) => (
  <img src={logo.url} alt="Mutuelle d'Assistance LE GARROT" className={`${className} w-auto`} />
);
