"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

// Boutique : visiteurs sans compte (consultation, panier), comptes « client » et admin (aperçu, sans panier).
export function BoutiqueGate({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, isClient, isGuest, loading } = useAuth();
  const router = useRouter();
  const allowed = isAdmin || isClient || isGuest;

  useEffect(() => {
    if (!loading && user && !allowed) router.replace("/");
  }, [loading, user, allowed, router]);

  if (loading || !allowed) return null;

  return (
    <>
      {isAdmin && (
        <div className="warn-banner shop-preview-banner">
          Aperçu de la boutique telle que la voient les clients (fiches publiées uniquement). Le
          panier est réservé aux comptes client.
        </div>
      )}
      {children}
    </>
  );
}
