"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, apiAssetUrl } from "@/lib/api";
import { ProductReviewsSection, RatingInline } from "@/components/shop/ProductReviews";
import { useAsync } from "@/lib/useAsync";
import { formatFCFA } from "@/lib/format";
import type { CatalogueFitment, ShopProductDetail } from "@/lib/types";
import { ErrorBox, Loading, useToast } from "@/components/ui";
import { PhotoPlaceholder, XREF_KIND_LABELS, formatYears } from "@/components/catalogue/shared";
import { PhotoCarousel } from "@/components/catalogue/PhotoCarousel";
import { SpecsTable } from "@/components/catalogue/SpecsEditor";
import { useMyVehicles } from "@/components/account/useMyVehicles";
import { vehicleLabel } from "@/lib/account";
import type { ClientVehicle } from "@/lib/types";
import { useCart } from "@/components/shop/CartContext";
import { QtyStepper } from "@/components/shop/QtyStepper";
import {
  CONDITION_HINTS,
  ConditionBadge,
  GRADE_HINTS,
  GRADE_LABELS,
  PriceTierTable,
  ProDiscountTable,
  conditionText,
  warrantyText,
} from "@/components/shop/PartCondition";

/** Jours pendant lesquels un retour est accepté après la livraison (même règle que le backend). */
const RETURN_WINDOW_DAYS = 7;

type Tab = "specs" | "description" | "fitments" | "xrefs";

export default function ShopProductPage() {
  const { id } = useParams<{ id: string }>();
  const product = useAsync(() => api.shopProduct(id), [id]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [tab, setTab] = useState<Tab>("fitments");

  useEffect(() => setPhotoIdx(0), [id]);
  useEffect(() => {
    if (product.data)
      setTab(product.data.specs.length > 0 || !product.data.description ? "specs" : "description");
  }, [product.data]);

  const p = product.data;

  function goTab(t: Tab) {
    setTab(t);
    document.getElementById("pp-tabs")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      {product.error && <ErrorBox message={product.error} />}
      {product.loading && !p && <Loading />}

      {p && (
        <>
          <nav className="pp-crumbs" aria-label="Fil d'Ariane">
            <Link href="/boutique">Boutique</Link>
            {p.category && (
              <>
                <span aria-hidden="true">›</span>
                <span>{p.category}</span>
              </>
            )}
            <span aria-hidden="true">›</span>
            <span className="mono">{p.reference}</span>
          </nav>

          <div className="pp-top">
            <div className="pp-gallery">
              <PhotoCarousel
                photos={p.photos}
                index={photoIdx}
                onIndexChange={setPhotoIdx}
                alt={p.designation}
              />
            </div>

            <div className="pp-info">
              <div className="pp-chips">
                <ConditionBadge condition={p.condition} grade={p.condition_grade} />
                {p.manufacturer && <span className="pp-chip brand">{p.manufacturer}</span>}
                {p.category && <span className="pp-chip">{p.category}</span>}
                {p.is_universal && <span className="pp-chip ok">Universelle</span>}
              </div>
              <h1 className="pp-title">{p.designation}</h1>
              <RatingInline
                avg={p.rating_avg}
                count={p.rating_count}
                size={15}
                showEmpty
                withLabel
                onClick={() => document.getElementById("avis")?.scrollIntoView({ behavior: "smooth" })}
              />
              <RefLine product={p} />
              <ConditionPanel product={p} />

              {p.specs.length > 0 && (
                <div className="pp-keyspecs">
                  <dl>
                    {p.specs.slice(0, 5).map((sp) => (
                      <div key={sp.label}>
                        <dt>{sp.label}</dt>
                        <dd>{sp.value}</dd>
                      </div>
                    ))}
                  </dl>
                  {p.specs.length > 5 && (
                    <button type="button" className="btn-link" style={{ paddingLeft: 0 }} onClick={() => goTab("specs")}>
                      Voir les {p.specs.length} caractéristiques
                    </button>
                  )}
                </div>
              )}

              <FitmentSummary product={p} onSeeAll={() => goTab("fitments")} />
              <MyGarageFit product={p} />

              <BuyBox product={p} />
            </div>
          </div>

          {!p.is_universal && <CompatChecker fitments={p.fitments} />}

          <section id="pp-tabs" className="pp-tabs-card card">
            <div className="pp-tabs" role="tablist">
              <TabButton active={tab === "specs"} onClick={() => setTab("specs")}>
                Caractéristiques
                {p.specs.length > 0 && <span className="pp-tab-count">{p.specs.length}</span>}
              </TabButton>
              {p.description && (
                <TabButton active={tab === "description"} onClick={() => setTab("description")}>
                  Description
                </TabButton>
              )}
              <TabButton active={tab === "fitments"} onClick={() => setTab("fitments")}>
                Véhicules compatibles
                {!p.is_universal && <span className="pp-tab-count">{p.fitments.length}</span>}
              </TabButton>
              <TabButton active={tab === "xrefs"} onClick={() => setTab("xrefs")}>
                Références équivalentes
                <span className="pp-tab-count">{p.cross_references.length}</span>
              </TabButton>
            </div>
            <div className="pp-tab-body">
              {tab === "specs" &&
                (p.specs.length > 0 ? (
                  <SpecsTable specs={p.specs} />
                ) : (
                  <BasicSpecs product={p} />
                ))}
              {tab === "description" && <div className="cat-prose">{p.description}</div>}
              {tab === "fitments" && <FitmentsTable product={p} />}
              {tab === "xrefs" && <XrefsTable product={p} />}
            </div>
          </section>

          <ProductReviewsSection productId={p.id} designation={p.designation} onSummaryChange={product.reload} />

          <SimilarProducts product={p} />
        </>
      )}
    </>
  );
}

// ---------- Référence (copiable) + équivalences en bref ----------
/** Pièce d'occasion / reconditionnée : ce que recouvre l'état annoncé. */
function ConditionPanel({ product: p }: { product: ShopProductDetail }) {
  const c = p.condition ?? "new";
  if (c === "new") return null;
  return (
    <div className={`pp-cond cond-${c}`}>
      <div className="pp-cond-head">
        <ConditionBadge condition={c} grade={p.condition_grade} />
        {p.condition_grade && <strong>{GRADE_LABELS[p.condition_grade]}</strong>}
      </div>
      <p>
        {CONDITION_HINTS[c]} {p.condition_grade && GRADE_HINTS[p.condition_grade]}
      </p>
      {p.condition_notes && <p className="pp-cond-notes">« {p.condition_notes} »</p>}
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
        {warrantyText(p.warranty_days) ? `${warrantyText(p.warranty_days)} · ` : ""}
        Retour sous {RETURN_WINDOW_DAYS} jours si la pièce ne convient pas.
      </p>
    </div>
  );
}

function RefLine({ product: p }: { product: ShopProductDetail }) {
  const toast = useToast();
  const oem = p.cross_references.filter((x) => x.kind === "oem").slice(0, 2);
  return (
    <div className="pp-refline">
      <span className="muted">Réf.</span>
      <span className="mono pp-ref">{p.reference}</span>
      <button
        type="button"
        className="pp-copy"
        title="Copier la référence"
        onClick={() => {
          navigator.clipboard?.writeText(p.reference);
          toast.push("Référence copiée.", "success");
        }}
      >
        <CopyIcon />
      </button>
      {oem.length > 0 && (
        <span className="muted pp-oem">
          · OEM {oem.map((x) => `${x.brand} ${x.reference}`).join(", ")}
        </span>
      )}
    </div>
  );
}

// ---------- Résumé de compatibilité sous le titre ----------
function FitmentSummary({ product: p, onSeeAll }: { product: ShopProductDetail; onSeeAll: () => void }) {
  if (p.is_universal) {
    return (
      <div className="pp-fit-summary">
        <CarIcon /> S&apos;adapte à tous les véhicules
      </div>
    );
  }
  const shown = p.fitments.slice(0, 3);
  const more = p.fitments.length - shown.length;
  return (
    <div className="pp-fit-summary">
      <CarIcon />
      <span>
        Compatible :{" "}
        {shown
          .map((f) => `${f.brand_name ?? ""} ${f.vehicle_model_name} (${formatYears(f.year_from, f.year_to)})`.trim())
          .join(" · ")}
        {more > 0 && ` · +${more}`}
      </span>
      <button type="button" className="btn-link" onClick={onSeeAll}>
        Tout voir
      </button>
    </div>
  );
}

/** Pièces en pré-commande au-delà du stock (même limite que le serveur). */
const PREORDER_MAX = 20;

// ---------- Prix, disponibilité, ajout au panier ----------
function BuyBox({ product: p }: { product: ShopProductDetail }) {
  const router = useRouter();
  const { enabled, add, cart } = useCart();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<"add" | "buy" | null>(null);

  const inCart = cart?.lines.find((l) => l.item_id === p.id)?.quantity ?? 0;
  // Au-delà du stock : pré-commande (Kickas commande au fournisseur), dans la limite du serveur.
  const maxQty = Math.max(0, Math.max(0, p.stock_quantity) + PREORDER_MAX - inCart);
  const backorder = Math.max(0, qty + inCart - Math.max(0, p.stock_quantity));
  const canBuy = enabled && p.orderable && maxQty > 0;

  useEffect(() => {
    if (qty > Math.max(1, maxQty)) setQty(Math.max(1, maxQty));
  }, [maxQty, qty]);

  async function addToCart(thenCheckout: boolean) {
    setBusy(thenCheckout ? "buy" : "add");
    const ok = await add(p.id, qty);
    setBusy(null);
    if (ok) {
      setQty(1);
      if (thenCheckout) router.push("/boutique/panier");
    }
  }

  // Compte pro : prix du palier atteint par la quantité choisie (+ ce qui est déjà au panier).
  const tiers = p.viewer_is_pro ? p.price_tiers ?? [] : [];
  const tierQty = qty + inCart;
  const tier = [...tiers].reverse().find((t) => tierQty >= t.min_qty) ?? null;

  const stock = p.stock_quantity;
  const stockState =
    p.price == null ? "none" : stock <= 0 ? "out" : stock <= 3 ? "low" : "ok";
  const stockLabel = {
    none: "Prix sur demande — contactez le vendeur",
    out: "Rupture de stock · disponible en pré-commande",
    low: `Disponible · plus que ${stock} en stock`,
    ok: `Disponible · ${stock} en stock`,
  }[stockState];

  return (
    <div className="pp-buy card">
      <div className="pp-price">
        {p.price_ttc != null ? (
          tier ? (
            <>
              <span className="pp-price-main">{formatFCFA(tier.price_ttc)}</span>
              <span className="pp-price-tax">TTC</span>
              <span className="pp-price-old">{formatFCFA(p.price_ttc)}</span>
            </>
          ) : (
            <>
              <span className="pp-price-main">{formatFCFA(p.price_ttc)}</span>
              <span className="pp-price-tax">TTC</span>
            </>
          )
        ) : (
          <span className="pp-price-main muted">Prix sur demande</span>
        )}
      </div>
      {p.price != null && (
        <div className="pp-price-ht">
          {formatFCFA(tier ? tier.price : p.price)} HT{tier && <> · votre prix pro dès {tier.min_qty} pièces</>}
        </div>
      )}
      {tiers.length > 0 ? (
        <PriceTierTable tiers={tiers} retailTtc={p.price_ttc} quantity={tierQty} />
      ) : (
        !p.viewer_is_pro && <ProDiscountTable discounts={p.pro_discounts ?? []} canRequest={enabled} />
      )}

      <div className={"pp-stock " + stockState}>
        <span className="pp-dot" aria-hidden="true" />
        {stockLabel}
      </div>

      {stockState === "out" && (
        <div className="pp-preorder">
          Kickas commande la pièce chez le fournisseur pour vous
          {p.delivery_days ? <> : livraison sous {p.delivery_days} jours environ</> : <> : l&apos;équipe vous confirme le délai</>}.
          Vous commandez et payez comme d&apos;habitude.
        </div>
      )}
      {stockState !== "out" && stockState !== "none" && p.delivery_days != null && (
        <div className="pp-delivery">
          <TruckIcon />
          <span>
            {p.delivery_days === 0 ? (
              "Disponible immédiatement"
            ) : (
              <>
                Livraison estimée <strong>{deliveryDate(p.delivery_days)}</strong>
                <span className="muted"> (sous {p.delivery_days} j)</span>
              </>
            )}
          </span>
        </div>
      )}

      {enabled ? (
        <>
          <div className="pp-actions">
            <QtyStepper
              value={qty}
              min={1}
              max={Math.max(1, maxQty)}
              onChange={setQty}
              disabled={!canBuy}
            />
            <button
              className="btn btn-primary pp-add"
              disabled={!canBuy || busy !== null}
              onClick={() => addToCart(false)}
            >
              <CartIcon /> {busy === "add" ? "Ajout…" : "Ajouter au panier"}
            </button>
          </div>
          <button
            className="btn pp-buynow"
            disabled={!canBuy || busy !== null}
            onClick={() => addToCart(true)}
          >
            {busy === "buy" ? "…" : stockState === "out" ? "Pré-commander" : "Commander maintenant"}
          </button>
          {backorder > 0 && stockState !== "out" && (
            <div className="pp-incart pre">
              {backorder} pièce{backorder > 1 ? "s" : ""} en pré-commande (au-delà du stock)
            </div>
          )}
          {inCart > 0 && (
            <div className="pp-incart">
              ✓ {inCart} déjà dans votre <Link href="/boutique/panier">panier</Link>
              {maxQty === 0 && " — limite de pré-commande atteinte"}
            </div>
          )}
          <Link
            className="pp-ask"
            href={`/boutique/messages?produit=${p.id}`}
          >
            <ChatBubbleIcon />{" "}
            {stockState === "out"
              ? "Besoin urgent ? Discuter avec l'équipe"
              : "Discuter avec le vendeur à propos de cette pièce"}
          </Link>
        </>
      ) : (
        <div className="pp-preview-note">Aperçu : l&apos;achat est réservé aux comptes client.</div>
      )}

      <ul className="pp-assurances">
        {!p.is_universal && p.fitments.length > 0 && (
          <li title="Si la pièce ne correspond pas au véhicule pour lequel elle est annoncée compatible, elle est reprise et remboursée intégralement.">
            <CheckIcon />{" "}
            <span>
              <strong>Garantie de compatibilité</strong> : pièce reprise et remboursée si elle ne va pas sur votre véhicule
            </span>
          </li>
        )}
        {warrantyText(p.warranty_days) && (
          <li>
            <CheckIcon /> {warrantyText(p.warranty_days)} contre les défauts de fonctionnement
          </li>
        )}
        <li>
          <CheckIcon /> Retour possible sous {RETURN_WINDOW_DAYS} jours après réception
        </li>
        <li>
          <CheckIcon /> Suivi de commande depuis votre espace
        </li>
        <li>
          <CheckIcon /> Annulation possible tant que la commande n&apos;est pas confirmée
        </li>
        <li>
          <CheckIcon /> Facture et bon de livraison fournis
        </li>
      </ul>
    </div>
  );
}

function deliveryDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return "le " + d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

// ---------- Vérificateur de compatibilité ----------
function CompatChecker({ fitments }: { fitments: CatalogueFitment[] }) {
  const brands = useMemo(() => {
    const map = new Map<string, string>();
    fitments.forEach((f) => map.set(f.brand_id, f.brand_name ?? "—"));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [fitments]);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");

  const models = useMemo(() => {
    const map = new Map<string, string>();
    fitments.filter((f) => f.brand_id === brand).forEach((f) => map.set(f.vehicle_model_id, f.vehicle_model_name));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [fitments, brand]);

  const y = /^\d{4}$/.test(year) ? Number(year) : null;
  const match = model
    ? fitments.find(
        (f) =>
          f.vehicle_model_id === model &&
          (y == null || ((!f.year_from || y >= f.year_from) && (!f.year_to || y <= f.year_to))),
      )
    : null;
  const fitOfModel = model ? fitments.find((f) => f.vehicle_model_id === model) : null;

  return (
    <section className="pp-checker card">
      <div className="pp-checker-head">
        <CarIcon />
        <div>
          <div className="pp-checker-title">Vérifiez la compatibilité avec votre véhicule</div>
          <div className="muted" style={{ fontSize: 12 }}>
            Choisissez la marque, le modèle et l&apos;année de votre véhicule.
          </div>
        </div>
      </div>
      <div className="pp-checker-form">
        <select
          className="select"
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setModel("");
          }}
        >
          <option value="">Marque</option>
          {brands.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select className="select" value={model} disabled={!brand} onChange={(e) => setModel(e.target.value)}>
          <option value="">Modèle</option>
          {models.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <input
          className="input num"
          inputMode="numeric"
          maxLength={4}
          placeholder="Année"
          value={year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
        />
        {model && (
          <div className={"pp-checker-result " + (match ? "ok" : "ko")}>
            {match ? (
              <>
                ✓ Compatible
                {match.engine && <span className="muted"> · motorisation {match.engine}</span>}
              </>
            ) : (
              <>
                ✗ Non compatible pour {year}
                {fitOfModel && (
                  <span className="muted"> · valable {formatYears(fitOfModel.year_from, fitOfModel.year_to)}</span>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <div className="muted" style={{ fontSize: 11.5, marginTop: 8 }}>
        Votre véhicule n&apos;est pas dans la liste ? Cette pièce n&apos;est pas référencée pour lui ;
        recherchez par la référence d&apos;origine.
      </div>
    </section>
  );
}

// ---------- Onglets ----------
function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="tab" aria-selected={active} className={"pp-tab" + (active ? " active" : "")} onClick={onClick}>
      {children}
    </button>
  );
}

function FitmentsTable({ product: p }: { product: ShopProductDetail }) {
  if (p.is_universal)
    return <div>Cette pièce est universelle : elle s&apos;adapte à tous les véhicules.</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Marque</th>
            <th>Modèle</th>
            <th>Années</th>
            <th>Motorisation</th>
            <th>Remarque</th>
          </tr>
        </thead>
        <tbody>
          {p.fitments.map((f) => (
            <tr key={f.id}>
              <td style={{ fontWeight: 600 }}>{f.brand_name}</td>
              <td>{f.vehicle_model_name}</td>
              <td className="nowrap">{formatYears(f.year_from, f.year_to)}</td>
              <td>{f.engine || <span className="muted">Toutes</span>}</td>
              <td>{f.notes || <span className="muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function XrefsTable({ product: p }: { product: ShopProductDetail }) {
  if (p.cross_references.length === 0)
    return <div className="muted">Aucune référence équivalente renseignée.</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Marque</th>
            <th>Référence</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          {p.cross_references.map((x) => (
            <tr key={x.id}>
              <td style={{ fontWeight: 600 }}>{x.brand}</td>
              <td className="mono">{x.reference}</td>
              <td>
                <span className={"cat-kind cat-kind-" + x.kind}>{XREF_KIND_LABELS[x.kind]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Pièces similaires (même catégorie) ----------
function SimilarProducts({ product: p }: { product: ShopProductDetail }) {
  const similar = useAsync(
    () =>
      p.category
        ? api.shopProducts({ category: p.category, limit: 9 })
        : Promise.resolve(null),
    [p.id, p.category],
  );
  const items = (similar.data?.items ?? []).filter((x) => x.id !== p.id).slice(0, 8);
  if (items.length === 0) return null;

  return (
    <section className="pp-similar">
      <h2 className="cat-h2">Dans la même catégorie</h2>
      <div className="pp-similar-row">
        {items.map((x) => (
          <Link key={x.id} href={`/boutique/produits/${x.id}`} className="pp-sim-card">
            <div className="pp-sim-img">
              {x.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={apiAssetUrl(x.thumbnail_url)} alt="" loading="lazy" />
              ) : (
                <PhotoPlaceholder size={24} />
              )}
            </div>
            <div className="pp-sim-body">
              <div className="cat-card-ref mono">{x.reference}</div>
              <div className="pp-sim-title">{x.designation}</div>
              <div className="pp-sim-price">
                {x.price_ttc != null ? formatFCFA(x.price_ttc) : "Prix sur demande"}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

// ---------- Icônes ----------
const svg = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
function CarIcon() {
  return (
    <svg {...svg}>
      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
      <circle cx="7" cy="17" r="2" />
      <path d="M9 17h6" />
      <circle cx="17" cy="17" r="2" />
    </svg>
  );
}
function TruckIcon() {
  return (
    <svg {...svg}>
      <rect x="1" y="3" width="15" height="13" rx="1" />
      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </svg>
  );
}
function CartIcon() {
  return (
    <svg {...svg} width={16} height={16}>
      <circle cx="9" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.5 3h2l2.4 12a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5l1.5-6.6H6" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg {...svg} width={14} height={14}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
function CopyIcon() {
  return (
    <svg {...svg} width={14} height={14}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

/** Sans caractéristiques saisies : fiche d'identité de base + invitation à questionner le vendeur. */
function BasicSpecs({ product: p }: { product: ShopProductDetail }) {
  const rows = [
    { label: "Référence", value: p.reference },
    p.manufacturer && { label: "Fabricant", value: p.manufacturer },
    p.category && { label: "Catégorie", value: p.category },
    { label: "État", value: conditionText(p.condition, p.condition_grade) },
    warrantyText(p.warranty_days) && { label: "Garantie", value: warrantyText(p.warranty_days) },
    { label: "Compatibilité", value: p.is_universal ? "Universelle" : `${p.fitments.length} modèle(s) de véhicule` },
    p.cross_references.length > 0 && {
      label: "Références équivalentes",
      value: String(p.cross_references.length),
    },
  ].filter(Boolean) as { label: string; value: string }[];
  return (
    <>
      <SpecsTable specs={rows} />
      <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>
        Caractéristiques détaillées non renseignées pour cette pièce.{" "}
        <Link
          className="pp-ask-inline"
          href={`/boutique/messages?produit=${p.id}`}
        >
          Demander une précision au vendeur
        </Link>
      </p>
    </>
  );
}

function ChatBubbleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function fitsVehicle(p: ShopProductDetail, v: ClientVehicle): boolean | null {
  if (p.is_universal) return true;
  if (!v.vehicle_model_id) return null; // véhicule hors référentiel : impossible de vérifier
  return p.fitments.some(
    (f) =>
      f.vehicle_model_id === v.vehicle_model_id &&
      (v.year == null || ((!f.year_from || v.year >= f.year_from) && (!f.year_to || v.year <= f.year_to))),
  );
}

/** « Mon garage » : compatibilité de la pièce avec les véhicules enregistrés du client. */
function MyGarageFit({ product: p }: { product: ShopProductDetail }) {
  const { vehicles } = useMyVehicles();
  if (!vehicles || vehicles.length === 0) return null;
  const shown = vehicles.slice(0, 3);
  return (
    <div className="pp-garage">
      {shown.map((v) => {
        const ok = fitsVehicle(p, v);
        if (ok === null) {
          return (
            <div key={v.id} className="pp-garage-row unk">
              <span className="pp-garage-icon" aria-hidden="true">?</span>
              <span>
                Compatibilité à confirmer pour votre <strong>{vehicleLabel(v)}</strong> —{" "}
                <Link href={`/boutique/messages?produit=${p.id}`}>demander au vendeur</Link>
              </span>
            </div>
          );
        }
        return (
          <div key={v.id} className={"pp-garage-row" + (ok ? " ok" : " ko")}>
            <span className="pp-garage-icon" aria-hidden="true">{ok ? "✓" : "!"}</span>
            <span>
              {ok ? "Compatible avec votre " : "Non référencée pour votre "}
              <strong>{vehicleLabel(v)}</strong>
              {v.nickname && <span className="muted"> ({v.nickname})</span>}
            </span>
          </div>
        );
      })}
      {vehicles.length > 3 && (
        <Link href="/boutique/compte/garage" className="pp-garage-more">
          + {vehicles.length - 3} autre(s) véhicule(s)
        </Link>
      )}
    </div>
  );
}
