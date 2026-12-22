"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, apiAssetUrl } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { formatDate, formatFCFA } from "@/lib/format";
import type { CatalogueItemSummary } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pagination } from "@/components/ui";
import { PhotoPlaceholder, useVehicles } from "@/components/catalogue/shared";
import { ConditionBadge } from "@/components/shop/PartCondition";
import type { PartCondition } from "@/lib/types";

const LIMIT = 24;
const STORAGE_KEY = "gocab_catalogue_filters";

type Filters = {
  search: string;
  brand_id: string;
  vehicle_model_id: string;
  year: string;
  category: string;
  manufacturer: string;
  universal: "" | "true" | "false";
  published: "" | "true" | "false";
  in_stock: "" | "true" | "false";
  condition?: "" | PartCondition;
  view: "grid" | "table";
  page: number;
};

const DEFAULT_FILTERS: Filters = {
  search: "",
  brand_id: "",
  vehicle_model_id: "",
  year: "",
  category: "",
  manufacturer: "",
  universal: "",
  published: "",
  in_stock: "",
  condition: "",
  view: "grid",
  page: 1,
};

// Les filtres sont conservés pendant la session : retour depuis une fiche = même liste.
function loadFilters(): Filters {
  if (typeof window === "undefined") return DEFAULT_FILTERS;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_FILTERS, ...JSON.parse(raw) } : DEFAULT_FILTERS;
  } catch {
    return DEFAULT_FILTERS;
  }
}

export default function CataloguePage() {
  const router = useRouter();
  const vehicles = useVehicles();
  const facets = useAsync(() => api.catalogueFacets(), []);

  const [f, setF] = useState<Filters>(DEFAULT_FILTERS);
  const [ready, setReady] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const saved = loadFilters();
    setF(saved);
    setDebouncedSearch(saved.search);
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(f));
  }, [f, ready]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(f.search), 350);
    return () => clearTimeout(t);
  }, [f.search]);

  // Toute modification de filtre ramène à la page 1.
  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    setF((prev) => ({ ...prev, [key]: value, page: key === "page" ? (value as number) : 1 }));
  }

  const yearNum = /^\d{4}$/.test(f.year) ? Number(f.year) : undefined;

  const list = useAsync(
    () =>
      ready
        ? api.listCatalogue({
            search: debouncedSearch.trim() || undefined,
            brand_id: f.vehicle_model_id ? undefined : f.brand_id || undefined,
            vehicle_model_id: f.vehicle_model_id || undefined,
            year: yearNum,
            category: f.category || undefined,
            manufacturer: f.manufacturer || undefined,
            universal: f.universal === "" ? undefined : f.universal === "true",
            published: f.published === "" ? undefined : f.published === "true",
            in_stock: f.in_stock === "" ? undefined : f.in_stock === "true",
            condition: f.condition || undefined,
            page: f.page,
            limit: LIMIT,
          })
        : new Promise<never>(() => {}),
    [
      ready,
      debouncedSearch,
      f.brand_id,
      f.vehicle_model_id,
      yearNum,
      f.category,
      f.manufacturer,
      f.universal,
      f.published,
      f.in_stock,
      f.condition,
      f.page,
    ],
  );

  const hasFilters =
    f.search ||
    f.brand_id ||
    f.vehicle_model_id ||
    f.year ||
    f.category ||
    f.manufacturer ||
    f.universal ||
    f.published ||
    f.in_stock ||
    f.condition;

  const items = list.data?.items ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Fiches pièces</h1>
          <div className="sub">
            Fiches pièces de référence : compatibilités véhicules, références équivalentes, photos
          </div>
        </div>
        <Link href="/catalogue/nouveau" className="btn btn-primary">
          + Nouvelle fiche
        </Link>
      </div>

      <div className="toolbar cat-toolbar">
        <div className="field cat-search">
          <label>Recherche</label>
          <input
            className="input"
            placeholder="Référence, réf. équivalente, désignation, fabricant…"
            value={f.search}
            onChange={(e) => set("search", e.target.value)}
          />
        </div>
        <div className="field">
          <label>Marque véhicule</label>
          <select
            className="select"
            value={f.brand_id}
            onChange={(e) =>
              setF((p) => ({ ...p, brand_id: e.target.value, vehicle_model_id: "", page: 1 }))
            }
          >
            <option value="">Toutes</option>
            {vehicles.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Modèle</label>
          <select
            className="select"
            value={f.vehicle_model_id}
            disabled={!f.brand_id}
            onChange={(e) => set("vehicle_model_id", e.target.value)}
          >
            <option value="">Tous</option>
            {vehicles.modelsOf(f.brand_id).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field" style={{ width: 90 }}>
          <label>Année</label>
          <input
            className="input num"
            inputMode="numeric"
            maxLength={4}
            placeholder="ex. 2018"
            value={f.year}
            onChange={(e) => set("year", e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <div className="field">
          <label>Catégorie</label>
          <select
            className="select"
            value={f.category}
            onChange={(e) => set("category", e.target.value)}
          >
            <option value="">Toutes</option>
            {facets.data?.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Fabricant</label>
          <select
            className="select"
            value={f.manufacturer}
            onChange={(e) => set("manufacturer", e.target.value)}
          >
            <option value="">Tous</option>
            {facets.data?.manufacturers.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Type</label>
          <select
            className="select"
            value={f.universal}
            onChange={(e) => set("universal", e.target.value as Filters["universal"])}
          >
            <option value="">Toutes</option>
            <option value="false">Spécifiques</option>
            <option value="true">Universelles</option>
          </select>
        </div>
        <div className="field">
          <label>Boutique</label>
          <select
            className="select"
            value={f.published}
            onChange={(e) => set("published", e.target.value as Filters["published"])}
          >
            <option value="">Toutes</option>
            <option value="true">Publiées</option>
            <option value="false">Non publiées</option>
          </select>
        </div>
        <div className="field">
          <label>Stock</label>
          <select
            className="select"
            value={f.in_stock}
            onChange={(e) => set("in_stock", e.target.value as Filters["in_stock"])}
          >
            <option value="">Tous</option>
            <option value="true">En stock</option>
            <option value="false">En rupture</option>
          </select>
        </div>
        <div className="field">
          <label>État</label>
          <select
            className="select"
            value={f.condition ?? ""}
            onChange={(e) => set("condition", e.target.value as Filters["condition"])}
          >
            <option value="">Tous</option>
            <option value="new">Neuf</option>
            <option value="used">Occasion</option>
            <option value="refurbished">Reconditionné</option>
          </select>
        </div>
        {hasFilters && (
          <button
            className="btn btn-sm"
            onClick={() => {
              setF((p) => ({ ...DEFAULT_FILTERS, view: p.view }));
              setDebouncedSearch("");
            }}
          >
            Réinitialiser
          </button>
        )}
        <div className="toolbar-spacer" />
        <div className="cat-view-toggle" role="group" aria-label="Affichage">
          <button
            className={f.view === "grid" ? "active" : ""}
            onClick={() => setF((p) => ({ ...p, view: "grid" }))}
            title="Vignettes"
          >
            ▦
          </button>
          <button
            className={f.view === "table" ? "active" : ""}
            onClick={() => setF((p) => ({ ...p, view: "table" }))}
            title="Liste"
          >
            ☰
          </button>
        </div>
      </div>

      {list.error && <ErrorBox message={list.error} />}

      {list.loading && !list.data ? (
        <Loading />
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            message={hasFilters ? "Aucune fiche ne correspond" : "Le catalogue est vide"}
            hint={
              hasFilters
                ? "Élargissez la recherche ou réinitialisez les filtres."
                : "Créez une première fiche pièce."
            }
          />
        </div>
      ) : f.view === "grid" ? (
        <div className={"cat-grid" + (list.loading ? " is-loading" : "")}>
          {items.map((it) => (
            <CatalogueCard key={it.id} item={it} />
          ))}
        </div>
      ) : (
        <div className={"table-wrap" + (list.loading ? " is-loading" : "")}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 52 }}></th>
                <th>Référence</th>
                <th>Désignation</th>
                <th>Fabricant</th>
                <th>Catégorie</th>
                <th>Véhicules</th>
                <th className="num">Prix HT</th>
                <th className="num">Stock</th>
                <th>Boutique</th>
                <th>Mise à jour</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr
                  key={it.id}
                  className="clickable"
                  onClick={() => router.push(`/catalogue/${it.id}`)}
                >
                  <td>
                    <Thumb url={it.thumbnail_url} small />
                  </td>
                  <td className="mono">{it.reference}</td>
                  <td style={{ fontWeight: 600 }}>
                    {it.designation}{" "}
                    <ConditionBadge condition={it.condition} grade={it.condition_grade} hideNew size="sm" />
                  </td>
                  <td>{it.manufacturer || <span className="muted">—</span>}</td>
                  <td>{it.category || <span className="muted">—</span>}</td>
                  <td>
                    <Compat item={it} />
                  </td>
                  <td className="num nowrap">
                    {it.price != null ? formatFCFA(it.price) : <span className="muted">—</span>}
                  </td>
                  <td className="num">
                    <StockValue qty={it.stock_quantity} />
                  </td>
                  <td>
                    <PublishedBadge published={it.is_published} />
                  </td>
                  <td className="nowrap muted">{formatDate(it.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {list.data && list.data.total > 0 && (
        <Pagination
          page={list.data.page}
          pages={list.data.pages}
          total={list.data.total}
          limit={LIMIT}
          onPage={(p) => set("page", p)}
        />
      )}
    </>
  );
}

function Thumb({ url, small }: { url: string | null; small?: boolean }) {
  return (
    <div className={"cat-thumb-box" + (small ? " small" : "")}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={apiAssetUrl(url)} alt="" loading="lazy" />
      ) : (
        <PhotoPlaceholder size={small ? 16 : 32} />
      )}
    </div>
  );
}

function StockValue({ qty }: { qty: number }) {
  return (
    <span className={"cat-stock" + (qty <= 0 ? " out" : "")}>
      {qty <= 0 ? "Rupture" : `${qty} en stock`}
    </span>
  );
}

function PublishedBadge({ published }: { published: boolean }) {
  return published ? (
    <span className="cat-pub on">Publiée</span>
  ) : (
    <span className="cat-pub">Non publiée</span>
  );
}

function Compat({ item }: { item: CatalogueItemSummary }) {
  if (item.is_universal) return <span className="badge accent">Universelle</span>;
  const shown = item.brands.slice(0, 3);
  const more = item.brands.length - shown.length;
  return (
    <span className="cat-compat">
      {shown.join(", ")}
      {more > 0 && ` +${more}`}
      <span className="muted">
        {" "}
        · {item.fitment_count} modèle{item.fitment_count > 1 ? "s" : ""}
      </span>
    </span>
  );
}

function CatalogueCard({ item }: { item: CatalogueItemSummary }) {
  return (
    <Link href={`/catalogue/${item.id}`} className="cat-card">
      <div className="cat-card-media">
        <Thumb url={item.thumbnail_url} />
        {!item.is_published && <span className="cat-card-flag">Non publiée</span>}
        {item.condition && item.condition !== "new" && (
          <span className="shop-card-cond">
            <ConditionBadge condition={item.condition} grade={item.condition_grade} size="sm" />
          </span>
        )}
      </div>
      <div className="cat-card-body">
        <div className="cat-card-ref mono">{item.reference}</div>
        <div className="cat-card-title">{item.designation}</div>
        <div className="cat-card-meta">
          {[item.manufacturer, item.category].filter(Boolean).join(" · ") || (
            <span className="muted">—</span>
          )}
        </div>
        <div className="cat-card-foot">
          <Compat item={item} />
        </div>
        <div className="cat-card-price">
          <span>{item.price != null ? formatFCFA(item.price) : <span className="muted">Sans prix</span>}</span>
          <StockValue qty={item.stock_quantity} />
        </div>
      </div>
    </Link>
  );
}
