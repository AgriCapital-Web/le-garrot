import { Logo } from "@/components/site/Logo";

type AnimatedGarrotLogoProps = {
  className?: string;
};

/**
 * Compatibilité avec les anciens appels : affiche désormais le logo officiel
 * partagé avec le menu du site, sans média animé distinct.
 */
export function AnimatedGarrotLogo({ className = "" }: AnimatedGarrotLogoProps) {
  return <Logo animate className={className} />;
}
