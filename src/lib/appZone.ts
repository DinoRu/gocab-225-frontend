export type AppZone = "pieces" | "ventes" | "centres" | "tarifs" | "catalogue" | "boutique";

export function zoneFromPath(pathname: string): AppZone {
  if (pathname === "/ventes" || pathname.startsWith("/ventes/")) return "ventes";
  if (pathname === "/centres" || pathname.startsWith("/centres/")) return "centres";
  if (pathname === "/tarifs" || pathname.startsWith("/tarifs/")) return "tarifs";
  if (pathname === "/boutique" || pathname.startsWith("/boutique/")) return "boutique";
  if (pathname === "/catalogue" || pathname.startsWith("/catalogue/")) return "catalogue";
  return "pieces";
}

