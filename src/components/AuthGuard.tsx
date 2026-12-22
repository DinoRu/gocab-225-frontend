"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { STAFF_KEY, useAuth } from "@/lib/auth";
import { rememberReturn, takeReturn } from "@/lib/returnTo";
import { Loading } from "@/components/ui";

// Pages réservées à l'admin (préfixes de chemin).
const ADMIN_ONLY = [
  "/paiements",
  "/statistiques",
  "/utilisateurs",
  "/fournisseurs",
  "/bons-de-commande",
  "/catalogue",
];

// Boutique ouverte sans compte : catalogue, pièces, vidéos, statuts, panier, points de retrait.
// Commandes, messages et compte demandent toujours la connexion.
const GUEST_PAGES = /^\/boutique(\/(produits|videos|statuts)(\/[^/]+)?|\/panier|\/points-retrait)?\/?$/;

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin, isClient } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isLoginPage = pathname === "/login";
  const isSignupPage = pathname === "/inscription"; // inscription publique (comptes client)
  // Pages légales : lisibles sans compte (liens depuis l'inscription, l'application et les stores).
  const isLegalPage = pathname === "/conditions" || pathname === "/confidentialite";
  const isPublicPage = isLoginPage || isSignupPage || isLegalPage;
  const isShopPage = pathname === "/boutique" || pathname.startsWith("/boutique/");
  const guestAllowed = GUEST_PAGES.test(pathname);
  // Un compte client n'a accès qu'à la boutique (le backend lui refuse les modules internes).
  const clientOutsideShop = !!user && isClient && !isShopPage && !isPublicPage;

  useEffect(() => {
    if (loading) return;
    if (!user && !isPublicPage && !guestAllowed) {
      // Adresse du site ouverte par un visiteur : la boutique.
      if (pathname === "/" && !localStorage.getItem(STAFF_KEY)) {
        router.replace("/boutique");
        return;
      }
      rememberReturn();
      router.replace("/login");
      return;
    }
    // Déjà connecté : l'inscription n'a plus de sens.
    if (user && isSignupPage) {
      router.replace(isClient ? (takeReturn() ?? "/boutique") : "/");
      return;
    }
    // Magazinier tentant une page admin → renvoyé à l'accueil.
    if (clientOutsideShop) {
      router.replace("/boutique");
      return;
    }
    if (user && !isAdmin && ADMIN_ONLY.some((p) => pathname.startsWith(p))) {
      router.replace("/");
    }
  }, [user, loading, isAdmin, isClient, pathname, isPublicPage, isSignupPage, guestAllowed, clientOutsideShop, router]);

  // La page de login s'affiche sans layout ni garde.
  if (isPublicPage) return <>{children}</>;

  if (loading || (!user && !guestAllowed)) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
        <Loading />
      </div>
    );
  }

  if (clientOutsideShop) return null;
  if (!user) return <>{children}</>;

  // Magazinier sur une page admin : on n'affiche rien le temps de la redirection.
  if (!isAdmin && ADMIN_ONLY.some((p) => pathname.startsWith(p))) {
    return null;
  }

  return <>{children}</>;
}
