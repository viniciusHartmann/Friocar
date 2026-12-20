/* eslint-disable @next/next/no-img-element */
/** A logo já contém o nome "FRIOCAR", então é exibida sozinha. */
export function Logo({ size = 40 }: { size?: number; withText?: boolean }) {
  return <img src="/logo.png" alt="Friocar — ar-condicionado automotivo" width={size} height={size} className="rounded-lg" />;
}
