"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiAssetUrl } from "@/lib/api";
import { RatingInline } from "@/components/shop/ProductReviews";
import { formatFCFA } from "@/lib/format";
import type { ShopFacetBrand, ShopFacetModel, ShopFacets, ShopProduct } from "@/lib/types";
import { PhotoPlaceholder } from "@/components/catalogue/shared";
import { useCart } from "./CartContext";
import { Availability } from "./Availability";
import { ConditionBadge, ProTeaser } from "@/components/shop/PartCondition";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * Logos intégrés (public/brands), utilisés quand aucun logo n'a été envoyé depuis la page Marques.
 * - avec `color` : SVG monochrome (Simple Icons) teinté dans la couleur de la marque ;
 * - sans `color` : SVG déjà en couleur, affiché tel quel.
 */
const BUILTIN_LOGOS: Record<string, { file: string; color?: string }> = {
  toyota: { file: "/brands/toyota.svg", color: "#EB0A1E" },
  hyundai: { file: "/brands/hyundai.svg", color: "#002C5E" },
  suzuki: { file: "/brands/suzuki.svg", color: "#E30613" },
  chery: { file: "/brands/chery.svg" },
  faw: { file: "/brands/faw.svg" },
  bestune: { file: "/brands/faw.svg" }, // Bestune est une marque du groupe FAW
  // Wikimedia Commons (domaine public) / Simple Icons (MG)
  jetour: { file: "/brands/jetour.svg" },
  omoda: { file: "/brands/omoda.svg" },
  jaecoo: { file: "/brands/jaecoo.svg" },
  geely: { file: "/brands/geely.svg" },
  haval: { file: "/brands/haval.svg" },
  jac: { file: "/brands/jac.svg" },
  byd: { file: "/brands/byd.svg" },
  dongfeng: { file: "/brands/dongfeng.svg" },
  maxus: { file: "/brands/maxus.svg" },
  wuling: { file: "/brands/wuling.svg" },
  foton: { file: "/brands/foton.svg" },
  brilliance: { file: "/brands/brilliance.svg" },
  mg: { file: "/brands/mg.svg" },
  // Fournis par le client
  changan: { file: "/brands/changan.svg" },
  gac: { file: "/brands/gac.svg" },
  "great wall": { file: "/brands/great-wall.svg" },
  hongqi: { file: "/brands/hongqi.svg" },
  kaiyi: { file: "/brands/kaiyi.svg" },
  lifan: { file: "/brands/lifan.svg" }, // Lifan est devenu Livan
  livan: { file: "/brands/lifan.svg" },
  baic: { file: "/brands/baic.svg" },
  sinotruk: { file: "/brands/sinotruk.svg" },
  forthing: { file: "/brands/forthing.svg" }, // Dongfeng Forthing
  exeed: { file: "/brands/exeed.svg" },
  dfsk: { file: "/brands/dfsk.svg" },
  jmc: { file: "/brands/jmc.svg" },
  shacman: { file: "/brands/shacman.svg" },
};

/** Logo de la marque (envoyé, sinon intégré), à défaut ses initiales sur une pastille colorée. */
export function BrandMark({ brand, size = 32 }: { brand: Pick<ShopFacetBrand, "name" | "logo_url">; size?: number }) {
  if (brand.logo_url) {
    return (
      <span className="brand-mark img" style={{ width: size, height: size }} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={apiAssetUrl(brand.logo_url)} alt="" loading="lazy" />
      </span>
    );
  }
  const builtin = BUILTIN_LOGOS[brand.name.trim().toLowerCase()];
  if (builtin && !builtin.color) {
    return (
      <span className="brand-mark img" style={{ width: size, height: size }} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={builtin.file} alt="" />
      </span>
    );
  }
  if (builtin?.color) {
    return (
      <span className="brand-mark img" style={{ width: size, height: size }} aria-hidden="true">
        <span
          className="brand-mark-svg"
          style={{
            background: builtin.color,
            WebkitMaskImage: `url(${builtin.file})`,
            maskImage: `url(${builtin.file})`,
          }}
        />
      </span>
    );
  }
  let h = 0;
  for (const c of brand.name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span
      className="brand-mark"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `hsl(${h} 50% 93%)`,
        color: `hsl(${h} 45% 30%)`,
      }}
    >
      {brand.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** Colonne de gauche : toutes les marques, plus « Toutes les pièces » et « Universelles ». */
export function BrandSidebar({
  facets,
  brandId,
  universal,
  onAll,
  onBrand,
  onUniversal,
}: {
  facets: ShopFacets | null;
  brandId: string;
  universal: boolean;
  onAll: () => void;
  onBrand: (id: string) => void;
  onUniversal: () => void;
}) {
  const [filter, setFilter] = useState("");
  const brands = (facets?.brands ?? []).filter((b) =>
    b.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <aside className="shopx-side card" aria-label="Marques de véhicules">
      <div className="shopx-side-head">
        <div className="shopx-side-title">Marques</div>
        {(facets?.brands.length ?? 0) > 8 && (
          <input
            className="input shopx-side-filter"
            placeholder="Filtrer…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
      </div>
      <nav className="shopx-brands">
        <button
          type="button"
          className={"shopx-brand all" + (!brandId && !universal ? " active" : "")}
          onClick={onAll}
        >
          <span className="brand-mark all" aria-hidden="true">
            <GridIcon />
          </span>
          <span className="shopx-brand-name">Toutes les pièces</span>
          <span className="shopx-brand-count">{facets?.total_count ?? ""}</span>
        </button>
        {!facets
          ? Array.from({ length: 6 }, (_, i) => <span key={i} className="shopx-brand skel" />)
          : brands.map((b) => (
              <button
                key={b.id}
                type="button"
                className={
                  "shopx-brand" + (b.id === brandId ? " active" : "") + (b.product_count ? "" : " empty")
                }
                onClick={() => onBrand(b.id)}
                aria-current={b.id === brandId ? "true" : undefined}
              >
                <BrandMark brand={b} size={38} />
                <span className="shopx-brand-name">{b.name}</span>
                <span className="shopx-brand-count">{b.product_count}</span>
              </button>
            ))}
        {facets && facets.universal_count > 0 && (
          <button
            type="button"
            className={"shopx-brand univ" + (universal ? " active" : "")}
            onClick={onUniversal}
          >
            <span className="brand-mark all" aria-hidden="true">✦</span>
            <span className="shopx-brand-name">Universelles</span>
            <span className="shopx-brand-count">{facets.universal_count}</span>
          </button>
        )}
      </nav>
    </aside>
  );
}

/** Illustration par défaut d'un modèle sans photo. */
export function CarArt({ label }: { label: string }) {
  return (
    <span className="car-art" aria-hidden="true">
      <svg viewBox="0 0 120 48" width="62%" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 34h6m92 0h6M14 34c0-4 3-7 7-7s7 3 7 7m64 0c0-4 3-7 7-7s7 3 7 7M28 34h64M8 34v-6c0-3 2-5 5-6l14-4 14-9c3-2 6-3 10-3h20c4 0 7 1 10 4l11 9 15 3c3 1 5 3 5 6v6" />
        <circle cx="21" cy="34" r="6" />
        <circle cx="99" cy="34" r="6" />
        <path d="M44 18l9-6c2-1 4-2 7-2h10v8zM74 10h3c3 0 5 1 7 3l6 5H74z" />
      </svg>
      <span className="car-art-label">{label}</span>
    </span>
  );
}

export function ModelPhoto({ model, brandName }: { model: ShopFacetModel; brandName: string }) {
  return model.thumbnail_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={apiAssetUrl(model.thumbnail_url)}
      alt={`${brandName} ${model.name}`}
      title={model.photo_credit ?? undefined}
      loading="lazy"
    />
  ) : (
    <CarArt label={brandName} />
  );
}

/** Grille des modèles d'une marque (photo, nom, nombre de pièces). */
export function ModelGrid({
  brand,
  onModel,
}: {
  brand: ShopFacetBrand;
  onModel: (id: string) => void;
}) {
  if (brand.models.length === 0) {
    return (
      <div className="card shopx-empty">
        Aucun modèle {brand.name} n&apos;est encore référencé.{" "}
        <Link href="/boutique/messages">Demandez votre pièce au vendeur →</Link>
      </div>
    );
  }
  return (
    <div className="shopx-models">
      {brand.models.map((m) => (
        <button
          key={m.id}
          type="button"
          className={"shopx-model card" + (m.product_count ? "" : " empty")}
          onClick={() => onModel(m.id)}
        >
          <span className="shopx-model-img">
            <ModelPhoto model={m} brandName={brand.name} />
          </span>
          <span className="shopx-model-body">
            <span className="shopx-model-brand">{brand.name}</span>
            <span className="shopx-model-name">{m.name}</span>
            <span className={"shopx-model-count" + (m.product_count ? "" : " none")}>
              {m.product_count ? plural(m.product_count, "pièce") : "Bientôt disponible"}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function ProductCard({ product: p }: { product: ShopProduct }) {
  const { enabled, add } = useCart();
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  return (
    <div className="cat-card shop-card">
      <Link href={`/boutique/produits/${p.id}`} className="shop-card-link">
        <div className="shop-card-img">
          {p.condition && p.condition !== "new" && (
            <span className="shop-card-cond">
              <ConditionBadge condition={p.condition} grade={p.condition_grade} size="sm" />
            </span>
          )}
          {p.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={apiAssetUrl(p.thumbnail_url)} alt="" loading="lazy" />
          ) : (
            <PhotoPlaceholder size={32} />
          )}
        </div>
        <div className="cat-card-body">
          {p.matched_reference ? (
            <div className="cat-card-ref shop-card-match" title="Référence retrouvée sur cette pièce">
              ✓ {p.matched_reference.kind === "oem" ? "Réf. d'origine" : "Équivalent"} {p.matched_reference.brand}{" "}
              <span className="mono">{p.matched_reference.reference}</span>
            </div>
          ) : (
            <div className="cat-card-ref mono">{p.reference}</div>
          )}
          <div className="cat-card-title">{p.designation}</div>
          <div className="cat-card-meta">
            {p.is_universal
              ? "Universelle"
              : p.brands.slice(0, 3).join(", ") + (p.brands.length > 3 ? "…" : "")}
          </div>
          <RatingInline avg={p.rating_avg} count={p.rating_count} size={13} />
        </div>
      </Link>
      <div className="shop-card-foot">
        <div>
          <div className="shop-price">{p.price_ttc != null ? formatFCFA(p.price_ttc) : "—"}</div>
          <ProTeaser fromTtc={p.pro_price_from_ttc} maxPct={p.pro_max_discount_pct} />
          <Availability p={p} />
        </div>
        {enabled && (
          <button
            type="button"
            className={"cart-fab" + (added ? " added" : "") + (busy ? " busy" : "")}
            disabled={!p.orderable || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await add(p.id, 1);
                setAdded(true);
                setTimeout(() => setAdded(false), 1400);
              } finally {
                setBusy(false);
              }
            }}
            aria-label={p.orderable ? `Ajouter ${p.designation} au panier` : "Pas disponible"}
            title={p.orderable ? "Ajouter au panier" : "Pas disponible"}
          >
            {added ? <CartCheckIcon /> : <CartPlusIcon />}
          </button>
        )}
      </div>
    </div>
  );
}

function CartPlusIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 3h2.2l2.1 11.2a1.6 1.6 0 0 0 1.6 1.3h8.9a1.6 1.6 0 0 0 1.6-1.2L21 7H6" />
      <circle cx="9.5" cy="20" r="1.4" />
      <circle cx="17" cy="20" r="1.4" />
      <path d="M13.5 8.6v4.2M11.4 10.7h4.2" />
    </svg>
  );
}

function CartCheckIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export type ProductLayout = "grid" | "list";
const LAYOUT_KEY = "gocab.shop.layout";

/** Disposition des pièces choisie par le client (grille ou liste), mémorisée sur l'appareil. */
export function useProductLayout(): [ProductLayout, (l: ProductLayout) => void] {
  const [layout, setLayout] = useState<ProductLayout>("grid");
  useEffect(() => {
    try {
      if (localStorage.getItem(LAYOUT_KEY) === "list") setLayout("list");
    } catch {
      /* stockage indisponible : grille par défaut */
    }
  }, []);
  const choose = (l: ProductLayout) => {
    setLayout(l);
    try {
      localStorage.setItem(LAYOUT_KEY, l);
    } catch {
      /* ignoré */
    }
  };
  return [layout, choose];
}

/** Bascule Grille / Liste. */
export function LayoutToggle({ value, onChange }: { value: ProductLayout; onChange: (l: ProductLayout) => void }) {
  return (
    <div className="shopx-layout" role="group" aria-label="Disposition des pièces">
      <button
        type="button"
        className={value === "grid" ? "active" : ""}
        aria-pressed={value === "grid"}
        title="Grille"
        onClick={() => onChange("grid")}
      >
        <GridIcon />
      </button>
      <button
        type="button"
        className={value === "list" ? "active" : ""}
        aria-pressed={value === "list"}
        title="Liste"
        onClick={() => onChange("list")}
      >
        <ListIcon />
      </button>
    </div>
  );
}

function ListIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="5" height="5" rx="1" />
      <rect x="3" y="15" width="5" height="5" rx="1" />
      <line x1="11" y1="6.5" x2="21" y2="6.5" />
      <line x1="11" y1="17.5" x2="21" y2="17.5" />
    </svg>
  );
}
