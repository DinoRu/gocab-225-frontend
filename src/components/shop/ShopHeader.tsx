"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { FEATURES } from "@/lib/features";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { useUnreadMessages } from "@/lib/useUnreadMessages";
import { useCart } from "@/components/shop/CartContext";
import { LoginLink } from "@/components/shop/LoginLink";
import { Avatar } from "@/components/shop/MessageParts";
import { ThemeSwitch } from "@/components/ThemeSwitch";

/**
 * En-tête dédié à la boutique (visiteurs, clients, et admin en aperçu) : bandeau de réassurance,
 * barre principale (logo, recherche, compte, panier) et barre des catégories.
 */
export function ShopHeader() {
  const { loading } = useAuth();
  // Session en cours de lecture : visiteur ou client, on ne sait pas encore.
  if (loading) return <header className="sh" />;
  return <ShopHeaderInner />;
}

function ShopHeaderInner() {
  // Catégories chargées une fois pour la recherche et la barre des catégories.
  const facets = useAsync(() => api.shopFacets(), []);
  const categories = facets.data?.categories ?? [];
  return (
    <header className="sh">
      <TrustStrip />
      <div className="sh-main">
        <div className="sh-inner sh-main-row">
          <Link href="/boutique" className="sh-logo" aria-label="Kickas — accueil de la boutique">
            <span className="sh-logo-mark" aria-hidden="true">
              <GearIcon />
            </span>
            <span className="sh-logo-text">
              <span>
                Kick<b>as</b>
              </span>
              <small>Pièces auto</small>
            </span>
          </Link>
          <Suspense fallback={<div className="sh-search" />}>
            <HeaderSearch categories={categories} />
          </Suspense>
          <HeaderActions />
        </div>
      </div>
      <CategoryBar categories={categories} />
    </header>
  );
}

function TrustStrip() {
  const { isAdmin } = useAuth();
  return (
    <div className="sh-strip">
      <div className="sh-inner sh-strip-row">
        <div className="sh-strip-items">
          <span>
            <TruckIcon /> Livraison 24–48 h à Abidjan
          </span>
          <span>
            <PhoneIcon /> Wave, Orange Money, espèces
          </span>
          <span className="hide-sm">
            <ShieldIcon /> Compatibilité garantie ou remboursée
          </span>
        </div>
        <div className="sh-strip-links">
          {isAdmin ? (
            <Link href="/catalogue">← Retour à l&apos;administration</Link>
          ) : (
            <>
              <Link href="/boutique/compte/pro" className="sh-strip-pro">
                <span className="pro-chip sm">PRO</span> Garages &amp; flottes
              </Link>
              <Link href="/boutique/points-retrait" className="hide-sm">
                Points de retrait
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Paramètres de la sélection du véhicule, conservés par la recherche et les catégories. */
const VEHICLE_KEYS = ["marque", "modele", "annee", "vue"] as const;

/** Recherche globale : écrit `?q=` (et `?categorie=`) dans l'URL du catalogue. */
function HeaderSearch({ categories }: { categories: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQ = pathname === "/boutique" ? params.get("q") ?? "" : "";
  const urlCat = pathname === "/boutique" ? params.get("categorie") ?? "" : "";
  const [q, setQ] = useState(urlQ);
  const [cat, setCat] = useState(urlCat);

  useEffect(() => setQ(urlQ), [urlQ]);
  useEffect(() => setCat(urlCat), [urlCat]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // Sur le catalogue, la recherche garde le véhicule déjà choisi.
    const s = new URLSearchParams();
    if (pathname === "/boutique") {
      for (const k of VEHICLE_KEYS) {
        const v = params.get(k);
        if (v) s.set(k, v);
      }
    }
    if (q.trim()) s.set("q", q.trim());
    if (cat) s.set("categorie", cat);
    router.push(s.toString() ? `/boutique?${s}` : "/boutique");
  }

  return (
    <form className="sh-search" role="search" onSubmit={submit}>
      <select
        className="sh-search-cat"
        value={cat}
        onChange={(e) => setCat(e.target.value)}
        aria-label="Catégorie"
      >
        <option value="">Toutes catégories</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <input
        className="sh-search-input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Référence d'origine, pièce, marque… ex. 04465-0K290, plaquettes"
        aria-label="Rechercher une pièce"
      />
      <button className="sh-search-btn" type="submit" aria-label="Rechercher">
        <SearchIcon />
        <span>Rechercher</span>
      </button>
    </form>
  );
}

function HeaderActions() {
  const { user, isClient, isGuest, logout } = useAuth();
  const { cart, enabled } = useCart();
  const unread = useUnreadMessages();
  const pathname = usePathname();
  const count = cart?.item_count ?? 0;

  // Petite animation du panier quand un article est ajouté.
  const [bump, setBump] = useState(false);
  const prev = useRef(count);
  useEffect(() => {
    if (count > prev.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 450);
      prev.current = count;
      return () => clearTimeout(t);
    }
    prev.current = count;
  }, [count]);

  const name = user?.full_name || user?.username || "";

  return (
    <nav className="sh-actions" aria-label="Mon espace">
      {isClient && (
        <>
          <HeaderLink
            href="/boutique/messages"
            label="Messages"
            active={pathname.startsWith("/boutique/messages")}
            badge={unread}
            icon={<ChatIcon />}
          />
          <HeaderLink
            href="/boutique/commandes"
            label="Commandes"
            className="sh-orders"
            active={pathname.startsWith("/boutique/commandes")}
            icon={<BoxIcon />}
          />
        </>
      )}
      <AccountMenu name={name} avatar={user?.avatar_url} isClient={isClient} isGuest={isGuest} onLogout={logout} />
      {enabled && (
        <Link
          href="/boutique/panier"
          className={"sh-cart" + (pathname === "/boutique/panier" ? " active" : "") + (bump ? " bump" : "")}
          aria-label={count ? `Panier — ${count} article(s)` : "Panier vide"}
        >
          <span className="sh-cart-icon">
            <CartIcon />
            {count > 0 && <span className="sh-badge">{count > 99 ? "99+" : count}</span>}
          </span>
          <span className="sh-cart-text">
            <small>Panier</small>
            {count > 0 && cart ? formatFCFA(cart.total_ttc) : "Vide"}
          </span>
        </Link>
      )}
    </nav>
  );
}

function HeaderLink({
  href,
  label,
  icon,
  active,
  badge,
  className,
}: {
  className?: string;
  href: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link href={href} className={"sh-link" + (className ? ` ${className}` : "") + (active ? " active" : "")} title={label}>
      <span className="sh-link-icon">
        {icon}
        {badge ? <span className="sh-badge">{badge > 99 ? "99+" : badge}</span> : null}
      </span>
      <span className="sh-link-label">{label}</span>
    </Link>
  );
}

function AccountMenu({
  name,
  avatar,
  isClient,
  isGuest,
  onLogout,
}: {
  name: string;
  avatar?: string | null;
  isClient: boolean;
  isGuest: boolean;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  return (
    <div className="sh-account" ref={ref}>
      <button
        type="button"
        className={"sh-link sh-account-btn" + (open || pathname.startsWith("/boutique/compte") ? " active" : "")}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={isGuest ? "Connexion ou inscription" : "Mon compte"}
      >
        {isGuest ? (
          <span className="sh-link-icon">
            <UserIcon />
          </span>
        ) : (
          <Avatar name={name} size={28} src={avatar} />
        )}
        <span className="sh-link-label sh-account-label">
          <small>Bonjour,</small>
          {isGuest ? "Connexion" : name.split(" ")[0]}
        </span>
        <span className="sh-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="sh-menu" role="menu">
          {!isGuest && (
            <div className="sh-menu-head">
              <Avatar name={name} size={36} src={avatar} />
              <div>
                <strong>{name}</strong>
                <span>{isClient ? "Compte client" : "Aperçu administrateur"}</span>
              </div>
            </div>
          )}
          {isGuest ? (
            <>
              <LoginLink role="menuitem">Se connecter</LoginLink>
              <LoginLink role="menuitem" signup>Créer un compte</LoginLink>
              <Link href="/boutique/points-retrait" role="menuitem">Points de retrait</Link>
            </>
          ) : isClient ? (
            <>
              <Link href="/boutique/compte" role="menuitem">Mon compte</Link>
              <Link href="/boutique/commandes" role="menuitem">Mes commandes</Link>
              <Link href="/boutique/compte/garage" role="menuitem">Mon garage</Link>
              <Link href="/boutique/compte/pro" role="menuitem">Compte pro</Link>
              <Link href="/boutique/messages" role="menuitem">Messages</Link>
              <Link href="/boutique/points-retrait" role="menuitem">Points de retrait</Link>
            </>
          ) : (
            <Link href="/catalogue" role="menuitem">Administration de la boutique</Link>
          )}
          <div className="sh-menu-theme">
            <span>Thème</span>
            <ThemeSwitch />
          </div>
          {!isGuest && (
            <button type="button" role="menuitem" className="sh-menu-logout" onClick={onLogout}>
              Déconnexion
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Barre des catégories : raccourcis vers le catalogue filtré. */
function CategoryBar({ categories }: { categories: string[] }) {
  const { isClient } = useAuth();
  return (
    <div className="sh-cats">
      <div className="sh-inner sh-cats-row">
        <Suspense fallback={null}>
          <CategoryLinks categories={categories} />
        </Suspense>
        {FEATURES.videos && (
          <Link href="/boutique/videos" className="sh-garage">
            <VideoIcon /> Vidéos
          </Link>
        )}
        {isClient && (
          <Link href="/boutique/compte/garage" className="sh-garage">
            <CarIcon /> Mon garage
          </Link>
        )}
      </div>
    </div>
  );
}

function CategoryLinks({ categories }: { categories: string[] }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const onShop = pathname === "/boutique";
  const current = onShop ? params.get("categorie") ?? "" : null;
  // Une catégorie choisie depuis le catalogue garde le véhicule et la recherche en cours.
  function hrefFor(c: string) {
    const s = new URLSearchParams();
    if (onShop) {
      for (const k of [...VEHICLE_KEYS, "q"]) {
        const v = params.get(k);
        if (v) s.set(k, v);
      }
    }
    s.set("categorie", c);
    return `/boutique?${s}`;
  }
  return (
    <nav className="sh-cats-list" aria-label="Catégories">
      <Link href="/boutique" className={"sh-cat all" + (onShop && !current && !params.get("q") ? " active" : "")}>
        <MenuIcon /> Toutes les pièces
      </Link>
      {categories.map((c) => (
        <Link
          key={c}
          href={hrefFor(c)}
          className={"sh-cat" + (current === c ? " active" : "")}
        >
          {c}
        </Link>
      ))}
    </nav>
  );
}

/* ---------- Icônes (trait) ---------- */
function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
const GearIcon = () => (
  <Svg size={22}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </Svg>
);
const SearchIcon = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </Svg>
);
const CartIcon = () => (
  <Svg size={24}>
    <circle cx="9" cy="21" r="1" />
    <circle cx="19" cy="21" r="1" />
    <path d="M2.5 3h2l2.4 12a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5l1.5-6.6H6" />
  </Svg>
);
const UserIcon = () => (
  <Svg>
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </Svg>
);
const ChatIcon = () => (
  <Svg>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </Svg>
);
const BoxIcon = () => (
  <Svg>
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.3 7 12 12 20.7 7" />
    <line x1="12" y1="22" x2="12" y2="12" />
  </Svg>
);
const TruckIcon = () => (
  <Svg size={14}>
    <rect x="1" y="3" width="15" height="13" rx="1" />
    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
  </Svg>
);
const PhoneIcon = () => (
  <Svg size={14}>
    <rect x="5" y="2" width="14" height="20" rx="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
  </Svg>
);
const ShieldIcon = () => (
  <Svg size={14}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </Svg>
);
const MenuIcon = () => (
  <Svg size={16}>
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </Svg>
);
const VideoIcon = () => (
  <Svg size={16}>
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M10.5 9v6l4.5-3z" />
  </Svg>
);
const CarIcon = () => (
  <Svg size={16}>
    <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
    <circle cx="7" cy="17" r="2" />
    <path d="M9 17h6" />
    <circle cx="17" cy="17" r="2" />
  </Svg>
);
