"use client";

import { usePathname } from "next/navigation";
import { Nav } from "@/components/Nav";
import { useAuth } from "@/lib/auth";
import { CartProvider } from "@/components/shop/CartContext";
import { ShopHeader } from "@/components/shop/ShopHeader";
import { zoneFromPath } from "@/lib/appZone";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isClient, isGuest } = useAuth();

  // La page de login s'affiche seule, sans nav ni layout applicatif.
  if (
    pathname === "/login" ||
    pathname === "/inscription" ||
    pathname === "/accueil" ||
    pathname === "/conditions" ||
    pathname === "/confidentialite"
  ) {
    return <>{children}</>;
  }

  // Panier partagé par la barre du haut (icône) et la boutique ; remis à zéro à chaque compte.
  return (
    <CartProvider key={user?.id ?? "anon"} mode={isClient ? "client" : isGuest ? "guest" : "off"}>
      {zoneFromPath(pathname) === "boutique" ? (
        // Boutique : en-tête marchand dédié, à la place de la barre de l'espace de gestion.
        <div className="app shop-app">
          <ShopHeader />
          <main className="content shop-content">{children}</main>
        </div>
      ) : (
        <div className="app">
          <Nav />
          <main className="content">{children}</main>
        </div>
      )}
    </CartProvider>
  );
}
