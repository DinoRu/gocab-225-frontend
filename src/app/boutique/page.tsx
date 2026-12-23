"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMyVehicles } from "@/components/account/useMyVehicles";
import { vehicleLabel } from "@/lib/account";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { EmptyState, ErrorBox, Loading, Pagination } from "@/components/ui";
import { CONDITION_LABELS } from "@/components/shop/PartCondition";
import { ShopHero } from "@/components/shop/ShopHero";
import { StatusBubbles } from "@/components/shop/StatusBubbles";
import { VideoStrip } from "@/components/shop/VideoStrip";
import { FEATURES } from "@/lib/features";
import { useCart } from "@/components/shop/CartContext";
import type { PartCondition } from "@/lib/types";
import {
  BrandMark,
  BrandSidebar,
  ModelGrid,
  ModelPhoto,
  LayoutToggle,
  ProductCard,
  useProductLayout,
} from "@/components/shop/CatalogueBrowse";

const LIMIT = 24;

export default function ShopPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ShopCatalogue />
    </Suspense>
  );
}

/**
 * Catalogue client : marques à gauche → modèles (avec photo) → pièces du modèle.
 * La sélection (marque, modèle, année, vue) vit dans l'URL : liens partageables, bouton Retour.
 */
function ShopCatalogue() {
  const router = useRouter();
  const params = useSearchParams();
  const brandId = params.get("marque") ?? "";
  const modelId = params.get("modele") ?? "";
  const yearParam = params.get("annee") ?? "";
  const universal = params.get("vue") === "universelles";
  // Recherche et catégorie viennent de l'URL (barre de recherche de l'en-tête, liens de catégories).
  const q = params.get("q") ?? "";
  const categoryParam = params.get("categorie") ?? "";

  const facets = useAsync(() => api.shopFacets(), []);
  const { vehicles } = useMyVehicles();
  // Recherche limitée aux pièces du modèle choisi (section « Pièces pour … »).
  const [modelSearch, setModelSearch] = useState("");
  const [modelDebounced, setModelDebounced] = useState("");
  const [year, setYear] = useState(yearParam);
  const [manufacturer, setManufacturer] = useState("");
  const [inStock, setInStock] = useState(false);
  const [condition, setCondition] = useState<"" | PartCondition>("");
  const [page, setPage] = useState(1);
  const [layout, setLayout] = useProductLayout();
  const { enabled: canBuy } = useCart();

  type Nav = Partial<Record<"marque" | "modele" | "annee" | "vue" | "q" | "categorie", string>>;
  /**
   * Change la sélection dans l'URL. La recherche (`q`) et la catégorie suivent le client d'un
   * véhicule à l'autre : elles ne sont retirées que si `next` les vide explicitement.
   */
  function go(next: Nav, push = true) {
    const merged: Nav = { q, categorie: categoryParam, ...next };
    const sp = new URLSearchParams();
    Object.entries(merged).forEach(([k, v]) => v && sp.set(k, v));
    const url = sp.toString() ? `/boutique?${sp.toString()}` : "/boutique";
    if (push) router.push(url, { scroll: false });
    else router.replace(url, { scroll: false });
  }

  // Nouvelle sélection : on repart de la première page et des filtres « pièces ».
  useEffect(() => {
    setPage(1);
    setManufacturer("");
    setCondition("");
    // La recherche en cours suit le client dans la section du modèle choisi.
    setModelSearch(q);
    setModelDebounced(q);
    setYear(yearParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandId, modelId, universal]);

  // Catégorie : lue dans l'URL (barre des catégories de l'en-tête ou filtre ci-dessous).
  const category = categoryParam;
  const vue = universal ? "universelles" : "";
  function setCategory(v: string) {
    go({ marque: brandId, modele: modelId, annee: yearParam, vue, categorie: v }, false);
  }
  useEffect(() => setPage(1), [categoryParam]);

  // Nouvelle recherche depuis l'en-tête : elle s'applique aussi dans la section du modèle.
  useEffect(() => {
    setPage(1);
    setModelSearch(q);
    setModelDebounced(q);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => {
      setModelDebounced(modelSearch);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [modelSearch]);

  // L'année est saisie librement puis reportée dans l'URL (sans empiler l'historique).
  useEffect(() => {
    if (!modelId || year === yearParam || (year && !/^\d{4}$/.test(year))) return;
    const t = setTimeout(() => go({ marque: brandId, modele: modelId, annee: year }, false), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  const brand = facets.data?.brands.find((b) => b.id === brandId) ?? null;
  const model = brand?.models.find((m) => m.id === modelId) ?? null;
  const yearNum = /^\d{4}$/.test(yearParam) ? Number(yearParam) : undefined;

  const products = useAsync(
    () =>
      api.shopProducts({
        // Modèle choisi : seule la recherche de la section s'applique (pièces de ce modèle).
        search: (modelId ? modelDebounced : q).trim() || undefined,
        brand_id: !modelId && brandId ? brandId : undefined,
        vehicle_model_id: modelId || undefined,
        year: modelId ? yearNum : undefined,
        universal: universal || undefined,
        category: category || undefined,
        manufacturer: manufacturer || undefined,
        in_stock: inStock || undefined,
        condition: condition || undefined,
        page,
        limit: LIMIT,
      }),
    [q, modelDebounced, brandId, modelId, yearNum, universal, category, manufacturer, inStock, condition, page],
  );

  const pieceFilters = category || manufacturer || inStock || condition || (modelId && modelSearch);
  const baseTitle = q && !modelId
    ? `Résultats pour « ${q} »`
    : universal
    ? "Pièces universelles"
    : model && brand
      ? `Pièces pour ${brand.name} ${model.name}${yearNum ? ` ${yearNum}` : ""}`
      : brand
        ? `Toutes les pièces ${brand.name}`
        : "Toutes les pièces";
  const productsTitle = category ? `${category} · ${baseTitle}` : baseTitle;

  return (
    <>
      {FEATURES.statuses && !brandId && !universal && !q && <StatusBubbles />}
      {!brandId && !universal && !q && (
        <ShopHero
          facets={facets.data}
          category={category}
          canBuy={canBuy}
          onClearCategory={() => setCategory("")}
          onVehicle={(b, m, y) => go({ marque: b, modele: m, annee: y })}
          onBrand={(b) => go({ marque: b })}
          onSearch={(text) => go({ q: text })}
        />
      )}
      {FEATURES.videos && !brandId && !universal && !q && !category && <VideoStrip />}

      {vehicles && vehicles.length > 0 && (
        <div className="shop-garage">
          <span className="shop-garage-title">Mon garage :</span>
          {vehicles.map((v) => {
            if (!v.brand_id || !v.vehicle_model_id) {
              return (
                <Link
                  key={v.id}
                  href="/boutique/messages"
                  className="shop-garage-chip custom"
                  title="Véhicule pas encore référencé : demandez la pièce au vendeur"
                >
                  🚗 {vehicleLabel(v)} · demander au vendeur
                </Link>
              );
            }
            const active = modelId === v.vehicle_model_id && yearParam === (v.year ? String(v.year) : "");
            return (
              <button
                key={v.id}
                type="button"
                className={"shop-garage-chip" + (active ? " active" : "")}
                onClick={() =>
                  active
                    ? go({ marque: v.brand_id ?? "" })
                    : go({ marque: v.brand_id ?? "", modele: v.vehicle_model_id ?? "", annee: v.year ? String(v.year) : "" })
                }
                title={active ? "Retirer ce filtre" : "Afficher les pièces compatibles"}
              >
                🚗 {vehicleLabel(v)}
                {active && <span aria-hidden="true"> ×</span>}
              </button>
            );
          })}
          <Link href="/boutique/compte/garage" className="shop-garage-manage">
            Gérer
          </Link>
        </div>
      )}

      {facets.error && <ErrorBox message={facets.error} />}

      <div className="shopx">
        <BrandSidebar
          facets={facets.data}
          brandId={brandId}
          universal={universal}
          onAll={() => go({})}
          onBrand={(id) => go({ marque: id })}
          onUniversal={() => go({ vue: "universelles" })}
        />

        <section className="shopx-main">
          {/* Fil d'Ariane */}
          {(brand || universal) && (
            <nav className="shopx-crumbs" aria-label="Fil d'Ariane">
              <button type="button" onClick={() => go({})}>Boutique</button>
              {universal && <span>Pièces universelles</span>}
              {brand && (
                <>
                  {model ? (
                    <button type="button" onClick={() => go({ marque: brand.id })}>{brand.name}</button>
                  ) : (
                    <span>{brand.name}</span>
                  )}
                  {model && <span>{model.name}</span>}
                </>
              )}
            </nav>
          )}

          {/* Marque choisie : ses modèles */}
          {brand && !model && (
            <>
              <div className="shopx-head">
                <BrandMark brand={brand} size={64} />
                <div>
                  <h2>{brand.name}</h2>
                  <p className="muted">
                    {brand.models.length
                      ? `Choisissez votre modèle — ${brand.models.length} modèle${brand.models.length > 1 ? "s" : ""}, ${brand.product_count} pièce${brand.product_count > 1 ? "s" : ""}`
                      : "Aucun modèle référencé pour le moment"}
                  </p>
                </div>
              </div>
              <ModelGrid brand={brand} onModel={(id) => go({ marque: brand.id, modele: id })} />
            </>
          )}

          {/* Modèle choisi : bandeau du véhicule */}
          {brand && model && (
            <div className="shopx-vehicle card">
              <div className="shopx-vehicle-img">
                <ModelPhoto model={model} brandName={brand.name} />
                {model.photo_url && model.photo_credit && (
                  <a
                    className="shopx-photo-credit"
                    href={model.photo_source_url ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Source de la photo"
                  >
                    {model.photo_credit}
                  </a>
                )}
              </div>
              <div className="shopx-vehicle-body">
                <div className="shopx-vehicle-brand">
                  <BrandMark brand={brand} size={28} /> {brand.name}
                </div>
                <h2>{model.name}</h2>
                <div className="muted" style={{ fontSize: 13 }}>
                  {model.product_count
                    ? `${model.product_count} pièce${model.product_count > 1 ? "s" : ""} compatible${model.product_count > 1 ? "s" : ""}`
                    : "Pas encore de pièce référencée"}
                </div>
                <div className="shopx-vehicle-year">
                  <label htmlFor="shopx-year">Année de votre véhicule</label>
                  <input
                    id="shopx-year"
                    className="input num"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="ex. 2018"
                    value={year}
                    onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
                  />
                  {year && (
                    <button type="button" className="btn-link" onClick={() => setYear("")}>
                      Toutes années
                    </button>
                  )}
                </div>
                {brand.models.length > 1 && (
                  <div className="shopx-siblings">
                    {brand.models.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={"shopx-sibling" + (m.id === model.id ? " active" : "")}
                        onClick={() => m.id !== model.id && go({ marque: brand.id, modele: m.id })}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Liste des pièces */}
          <div className="shopx-products-head">
            <h2>{productsTitle}</h2>
            {q && !modelId && (
              <button type="button" className="btn-link" onClick={() => go({ marque: brandId, vue, q: "" })}>
                Effacer la recherche
              </button>
            )}
            {products.data && <span className="muted">{products.data.total} résultat{products.data.total > 1 ? "s" : ""}</span>}
            <LayoutToggle value={layout} onChange={setLayout} />
          </div>
          <div className="shopx-filters">
            {model && brand && (
              <input
                className="input shopx-model-search"
                type="search"
                placeholder={`Nom ou référence d'une pièce ${brand.name} ${model.name}…`}
                aria-label={`Rechercher dans les pièces ${brand.name} ${model.name}`}
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
              />
            )}
            <select className="select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Catégorie">
              <option value="">Toutes catégories</option>
              {facets.data?.categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select className="select" value={manufacturer} onChange={(e) => { setManufacturer(e.target.value); setPage(1); }} aria-label="Fabricant">
              <option value="">Tous fabricants</option>
              {facets.data?.manufacturers.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              className="select"
              value={condition}
              onChange={(e) => { setCondition(e.target.value as "" | PartCondition); setPage(1); }}
              aria-label="État de la pièce"
            >
              <option value="">Neuf et occasion</option>
              {(["new", "used", "refurbished"] as const).map((c) => (
                <option key={c} value={c} disabled={facets.data?.conditions?.[c] === 0}>
                  {CONDITION_LABELS[c]}
                  {facets.data?.conditions ? ` (${facets.data.conditions[c]})` : ""}
                </option>
              ))}
            </select>
            <label className="shop-check">
              <input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setPage(1); }} />
              Disponibles uniquement
            </label>
            {pieceFilters && (
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setCategory("");
                  setManufacturer("");
                  setInStock(false);
                  setCondition("");
                  setModelSearch("");
                  setPage(1);
                }}
              >
                Effacer les filtres
              </button>
            )}
          </div>

          {products.error && <ErrorBox message={products.error} />}
          {products.loading && !products.data ? (
            <Loading />
          ) : products.data && products.data.items.length === 0 ? (
            <div className="card">
              <EmptyState
                message="Aucune pièce trouvée"
                hint={
                  model && modelDebounced.trim()
                    ? `Aucune pièce ${brand?.name ?? ""} ${model.name} ne correspond à « ${modelDebounced.trim()} ». Essayez une autre référence, ou demandez-la au vendeur.`
                    : model
                    ? "Le vendeur peut sûrement vous la trouver : écrivez-lui depuis la messagerie."
                    : q || pieceFilters
                      ? "Essayez une autre référence ou élargissez les filtres."
                      : "Le catalogue en ligne est vide pour le moment."
                }
              />
              {model && (
                <div style={{ textAlign: "center", paddingBottom: 18 }}>
                  <Link href="/boutique/messages" className="btn">Demander une pièce au vendeur</Link>
                </div>
              )}
            </div>
          ) : (
            <div
              className={
                (layout === "list" ? "shopx-list" : "cat-grid shopx-grid") + (products.loading ? " is-loading" : "")
              }
            >
              {products.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          {products.data && products.data.total > 0 && (
            <Pagination
              page={products.data.page}
              pages={products.data.pages}
              total={products.data.total}
              limit={LIMIT}
              onPage={setPage}
            />
          )}

          {model && facets.data && facets.data.universal_count > 0 && (
            <button type="button" className="shopx-univ-hint" onClick={() => go({ vue: "universelles" })}>
              ✦ {facets.data.universal_count} pièce{facets.data.universal_count > 1 ? "s" : ""} universelle
              {facets.data.universal_count > 1 ? "s" : ""} s&apos;adapte{facets.data.universal_count > 1 ? "nt" : ""} aussi à votre véhicule →
            </button>
          )}
        </section>
      </div>
    </>
  );
}
