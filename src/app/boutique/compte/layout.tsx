"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import { PROFILE_CHANGED } from "@/lib/account";
import type { ClientProfile } from "@/lib/types";
import { EmptyState } from "@/components/ui";
import { useCart } from "@/components/shop/CartContext";
import { AvatarEditor } from "@/components/account/AvatarEditor";
import { ProfileContext } from "@/components/account/ProfileContext";
import { AccIcon } from "@/components/account/AccIcon";

const SECTIONS = [
  { href: "/boutique/compte", label: "Tableau de bord", icon: "dash" },
  { href: "/boutique/compte/informations", label: "Mes informations", icon: "user" },
  { href: "/boutique/compte/garage", label: "Mon garage", icon: "car" },
  { href: "/boutique/compte/adresses", label: "Adresses de livraison", icon: "pin" },
  { href: "/boutique/compte/pro", label: "Compte pro", icon: "pro" },
  { href: "/boutique/compte/securite", label: "Sécurité", icon: "lock" },
] as const;
const SHORTCUTS = [
  { href: "/boutique/commandes", label: "Mes commandes", icon: "box" },
  { href: "/boutique/messages", label: "Messages", icon: "chat" },
] as const;

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { enabled } = useCart();
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const load = () =>
      api
        .getProfile()
        .then((p) => {
          setProfile(p);
          setError(false);
        })
        .catch(() => setError(true));
    load();
    window.addEventListener(PROFILE_CHANGED, load);
    return () => window.removeEventListener(PROFILE_CHANGED, load);
  }, [enabled]);

  if (!enabled) {
    return (
      <div className="card">
        <EmptyState message="L'espace « Mon compte » est réservé aux comptes client." />
      </div>
    );
  }

  const name = profile?.client.name ?? "";
  const since = profile
    ? new Date(profile.member_since).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
    : "";
  const pro = profile?.pro;
  const st = profile?.stats;

  return (
    <ProfileContext.Provider value={{ profile, setProfile }}>
      {/* Bandeau du profil : identité, statut pro et chiffres clés. */}
      <section className="accx-banner">
        {profile ? (
          <>
            <div className="accx-id">
              <div className="accx-avatar">
                <AvatarEditor name={name} size={76} />
              </div>
              <div className="accx-id-text">
                <div className="accx-name">
                  {name}
                  {pro?.status === "approved" && <span className="pro-chip">PRO</span>}
                </div>
                <div className="accx-sub">
                  @{profile.username} · Client depuis {since}
                  {pro?.status === "approved" && pro.type_label && <> · {pro.type_label}</>}
                </div>
                {pro?.status !== "approved" && (
                  <Link href="/boutique/compte/pro" className="accx-pro-cta">
                    <span className="pro-chip sm">PRO</span>
                    {pro?.status === "pending" ? "Demande pro en cours d'examen" : "Garage ou flotte ? Obtenez les prix pro →"}
                  </Link>
                )}
              </div>
            </div>
            {st && (
              <div className="accx-kpis">
                <Link href="/boutique/commandes" className="accx-kpi">
                  <strong>{st.orders_total}</strong>
                  <span>Commandes</span>
                </Link>
                <Link href="/boutique/commandes" className={"accx-kpi" + (st.orders_in_progress ? " hot" : "")}>
                  <strong>{st.orders_in_progress}</strong>
                  <span>En cours</span>
                </Link>
                <div className="accx-kpi">
                  <strong>{formatFCFA(st.total_spent)}</strong>
                  <span>Total des achats</span>
                </div>
                <Link href="/boutique/messages" className={"accx-kpi" + (st.unread_messages ? " hot" : "")}>
                  <strong>{st.unread_messages}</strong>
                  <span>Messages non lus</span>
                </Link>
              </div>
            )}
          </>
        ) : error ? (
          <div className="accx-sub">Profil indisponible.</div>
        ) : (
          <div className="accx-skel" />
        )}
      </section>

      <div className="acc accx">
        <aside className="acc-side">
          <nav className="acc-nav card accx-nav" aria-label="Mon compte">
            <div className="accx-nav-title">Mon compte</div>
            {SECTIONS.map((s) => {
              const active = s.href === "/boutique/compte" ? pathname === s.href : pathname.startsWith(s.href);
              return (
                <Link key={s.href} href={s.href} className={"acc-nav-item" + (active ? " active" : "")}>
                  <span className="accx-nav-icon"><AccIcon name={s.icon} /></span>
                  {s.label}
                </Link>
              );
            })}
            <div className="accx-nav-title">Mes achats</div>
            {SHORTCUTS.map((s) => (
              <Link key={s.href} href={s.href} className="acc-nav-item">
                <span className="accx-nav-icon"><AccIcon name={s.icon} /></span>
                {s.label}
                {s.icon === "chat" && !!profile?.stats.unread_messages && (
                  <span className="acc-nav-badge">{profile.stats.unread_messages}</span>
                )}
              </Link>
            ))}
          </nav>
          <Link href="/boutique/messages" className="accx-help">
            <strong>Besoin d&apos;aide ?</strong>
            <span>Un vendeur vous répond : envoyez la photo de votre pièce ou de votre carte grise.</span>
            <span className="accx-help-btn">Écrire au vendeur</span>
          </Link>
        </aside>
        <div className="acc-main">{children}</div>
      </div>
    </ProfileContext.Provider>
  );
}
