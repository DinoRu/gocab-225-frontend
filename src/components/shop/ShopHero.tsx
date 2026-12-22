"use client";

import { useState } from "react";
import type { ShopFacets } from "@/lib/types";
import { BrandMark } from "@/components/shop/CatalogueBrowse";
import { VinSearch } from "@/components/shop/VinSearch";

type Tab = "vehicle" | "ref" | "vin";

/**
 * Bandeau d'accueil de la boutique : recherche par véhicule (marque → modèle → année),
 * par référence, ou par VIN / carte grise, plus les marques les plus fournies.
 */
export function ShopHero({
  facets,
  category,
  canBuy,
  onClearCategory,
  onVehicle,
  onBrand,
  onSearch,
}: {
  facets: ShopFacets | null;
  /** Catégorie déjà choisie dans l'en-tête : la recherche du hero s'y limite. */
  category: string;
  canBuy: boolean;
  onClearCategory: () => void;
  onVehicle: (brandId: string, modelId: string, year: string) => void;
  onBrand: (brandId: string) => void;
  onSearch: (q: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("vehicle");
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [year, setYear] = useState("");
  const [q, setQ] = useState("");

  const brands = facets?.brands ?? [];
  const brand = brands.find((b) => b.id === brandId);
  const years = Array.from({ length: new Date().getFullYear() - 1999 }, (_, i) => new Date().getFullYear() - i);
  const popular = [...brands].filter((b) => b.product_count > 0).sort((a, b) => b.product_count - a.product_count).slice(0, 8);

  return (
    <section className="hx">
      <div className="hx-glow" aria-hidden="true" />
      <div className="hx-body">
        <div className="hx-copy">
          <span className="hx-kicker">
            {facets ? `${facets.total_count} pièces en ligne` : "Pièces auto"} · neuves &amp; occasion contrôlée
          </span>
          <h1>
            La bonne pièce, <em>du premier coup.</em>
          </h1>
          <p>
            Choisissez votre véhicule : nous n&apos;affichons que les pièces compatibles. Si elle ne va pas, elle est
            reprise et remboursée.
          </p>
        </div>

        <div className="hx-finder">
          <div className="hx-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "vehicle"} className={tab === "vehicle" ? "active" : ""} onClick={() => setTab("vehicle")}>
              <CarIcon /> Mon véhicule
            </button>
            <button type="button" role="tab" aria-selected={tab === "ref"} className={tab === "ref" ? "active" : ""} onClick={() => setTab("ref")}>
              <TagIcon /> Référence
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "vin"}
              className={tab === "vin" ? "active" : ""}
              onClick={() => setTab("vin")}
            >
              <CardIcon /> VIN / carte grise
            </button>
          </div>

          {category && (
            <div className="hx-scope">
              Recherche limitée à la catégorie <strong>{category}</strong>
              <button type="button" onClick={onClearCategory} aria-label={`Retirer la catégorie ${category}`}>
                Toutes catégories ×
              </button>
            </div>
          )}

          {tab === "vehicle" && (
            <form
              className="hx-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (brandId && modelId) onVehicle(brandId, modelId, year);
                else if (brandId) onBrand(brandId);
              }}
            >
              <label className="hx-field">
                <span>1. Marque</span>
                <select
                  value={brandId}
                  onChange={(e) => {
                    setBrandId(e.target.value);
                    setModelId("");
                  }}
                >
                  <option value="">Choisir la marque</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="hx-field">
                <span>2. Modèle</span>
                <select value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={!brand}>
                  <option value="">{brand ? "Choisir le modèle" : "—"}</option>
                  {brand?.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.product_count ? ` (${m.product_count})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="hx-field small">
                <span>3. Année</span>
                <select value={year} onChange={(e) => setYear(e.target.value)} disabled={!modelId}>
                  <option value="">Toutes</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
              <button className="hx-go" disabled={!brandId}>
                <SearchIcon /> Voir les pièces
              </button>
            </form>
          )}

          {tab === "ref" && (
            <form
              className="hx-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (q.trim()) onSearch(q.trim());
              }}
            >
              <label className="hx-field grow">
                <span>Référence d&apos;origine, équivalente ou nom de la pièce</span>
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="ex. 90919-02258, disque de frein, 5W-40…"
                  autoFocus
                />
              </label>
              <button className="hx-go" disabled={!q.trim()}>
                <SearchIcon /> Rechercher
              </button>
            </form>
          )}

          {tab === "vin" && (
            <div className="hx-vin">
              <VinSearch
                embedded
                brands={facets?.brands ?? []}
                canBuy={canBuy}
                onPick={({ brandId: b, modelId: m, year: y }) => onVehicle(b, m, y ? String(y) : "")}
              />
            </div>
          )}
        </div>

        {popular.length > 0 && (
          <div className="hx-brands">
            <span className="hx-brands-title">Marques les plus demandées</span>
            <div className="hx-brands-row">
              {popular.map((b) => (
                <button key={b.id} type="button" className="hx-brand" onClick={() => onBrand(b.id)} title={`Pièces ${b.name}`}>
                  <BrandMark brand={b} size={30} />
                  <span>{b.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <ul className="hx-trust">
        <li>
          <ShieldIcon />
          <div>
            <strong>Compatibilité garantie</strong>
            <span>Reprise et remboursement sinon</span>
          </div>
        </li>
        <li>
          <PhoneIcon />
          <div>
            <strong>Mobile Money</strong>
            <span>Wave, Orange Money</span>
          </div>
        </li>
        <li>
          <TruckIcon />
          <div>
            <strong>Livraison 24–48 h</strong>
            <span>ou retrait en point relais</span>
          </div>
        </li>
        <li>
          <ChatIcon />
          <div>
            <strong>Un vendeur vous répond</strong>
            <span>Envoyez la photo de votre pièce</span>
          </div>
        </li>
      </ul>
    </section>
  );
}

function Svg({ children, size = 18 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const SearchIcon = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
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
const TagIcon = () => (
  <Svg size={16}>
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </Svg>
);
const CardIcon = () => (
  <Svg size={16}>
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <line x1="6" y1="10" x2="12" y2="10" />
    <line x1="6" y1="14" x2="16" y2="14" />
  </Svg>
);
const ShieldIcon = () => (
  <Svg size={26}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </Svg>
);
const PhoneIcon = () => (
  <Svg size={26}>
    <rect x="5" y="2" width="14" height="20" rx="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
  </Svg>
);
const TruckIcon = () => (
  <Svg size={26}>
    <rect x="1" y="3" width="15" height="13" rx="1" />
    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
  </Svg>
);
const ChatIcon = () => (
  <Svg size={26}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </Svg>
);
