"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import type {
  CatalogueSpec,
  CatalogueItem,
  CatalogueItemInput,
  ConditionGrade,
  CrossRefKind,
  PartCondition,
  PartDetail,
} from "@/lib/types";
import { ErrorBox } from "@/components/ui";
import { formatFCFA } from "@/lib/format";
import { XREF_KIND_LABELS, XREF_KINDS, useVehicles } from "./shared";
import { NEW_OPTION, VehicleQuickAdd } from "./VehicleQuickAdd";
import { SpecsEditor, newSpecRow, type SpecRow } from "./SpecsEditor";
import { CONDITION_HINTS, CONDITION_LABELS, GRADE_HINTS, GRADE_LABELS } from "@/components/shop/PartCondition";

type TierRow = { key: number; min_qty: string; price: string };
let tierKey = 0;
const WARRANTY_PRESETS = [
  { days: "", label: "Aucune" },
  { days: "30", label: "1 mois" },
  { days: "90", label: "3 mois" },
  { days: "180", label: "6 mois" },
  { days: "365", label: "1 an" },
  { days: "730", label: "2 ans" },
];

type FitmentRow = {
  key: number;
  brand_id: string;
  vehicle_model_id: string;
  year_from: string;
  year_to: string;
  engine: string;
  notes: string;
};

type XrefRow = {
  key: number;
  brand: string;
  reference: string;
  kind: CrossRefKind;
  notes: string;
};

type LinkedPart = { id: string; reference: string; designation: string } | null;

let rowSeq = 0;
const nextKey = () => ++rowSeq;

const emptyFitment = (): FitmentRow => ({
  key: nextKey(),
  brand_id: "",
  vehicle_model_id: "",
  year_from: "",
  year_to: "",
  engine: "",
  notes: "",
});

const emptyXref = (): XrefRow => ({
  key: nextKey(),
  brand: "",
  reference: "",
  kind: "equivalent",
  notes: "",
});

const CURRENT_YEAR = new Date().getFullYear();

function parseYear(v: string): number | null | "invalid" {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isInteger(n) || n < 1950 || n > 2100) return "invalid";
  return n;
}

export function CatalogueForm({
  item,
  onSaved,
  onCancel,
}: {
  item: CatalogueItem | null;
  onSaved: (saved: CatalogueItem) => void;
  onCancel: () => void;
}) {
  const vehicles = useVehicles();
  const facets = useAsync(() => api.catalogueFacets(), []);

  const [reference, setReference] = useState(item?.reference ?? "");
  const [designation, setDesignation] = useState(item?.designation ?? "");
  const [manufacturer, setManufacturer] = useState(item?.manufacturer ?? "");
  const [category, setCategory] = useState(item?.category ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [part, setPart] = useState<LinkedPart>(item?.part ?? null);
  const [price, setPrice] = useState(item?.price != null ? String(Number(item.price)) : "");
  const [purchasePrice, setPurchasePrice] = useState(
    item?.purchase_price != null ? String(Number(item.purchase_price)) : "",
  );
  const [stock, setStock] = useState(item ? String(item.stock_quantity) : "0");
  const [deliveryDays, setDeliveryDays] = useState(
    item?.delivery_days != null ? String(item.delivery_days) : "",
  );
  const [published, setPublished] = useState(item?.is_published ?? false);
  const [condition, setCondition] = useState<PartCondition>(item?.condition ?? "new");
  const [grade, setGrade] = useState<ConditionGrade | "">(item?.condition_grade ?? "");
  const [conditionNotes, setConditionNotes] = useState(item?.condition_notes ?? "");
  const [warranty, setWarranty] = useState(item?.warranty_days != null ? String(item.warranty_days) : "");
  const [tiers, setTiers] = useState<TierRow[]>(
    () =>
      item?.price_tiers.map((t) => ({ key: ++tierKey, min_qty: String(t.min_qty), price: String(Number(t.price)) })) ?? [],
  );

  const [specs, setSpecs] = useState<SpecRow[]>(() => item?.specs.map((x) => newSpecRow(x)) ?? []);

  const [fitments, setFitments] = useState<FitmentRow[]>(
    () =>
      item?.fitments.map((f) => ({
        key: nextKey(),
        brand_id: f.brand_id,
        vehicle_model_id: f.vehicle_model_id,
        year_from: f.year_from ? String(f.year_from) : "",
        year_to: f.year_to ? String(f.year_to) : "",
        engine: f.engine ?? "",
        notes: f.notes ?? "",
      })) ?? [],
  );
  const [xrefs, setXrefs] = useState<XrefRow[]>(
    () =>
      item?.cross_references.map((x) => ({
        key: nextKey(),
        brand: x.brand,
        reference: x.reference,
        kind: x.kind,
        notes: x.notes ?? "",
      })) ?? [],
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ajout rapide marque / modèle depuis une ligne de compatibilité.
  const [quickAdd, setQuickAdd] = useState<{ rowKey: number; brandId: string | null } | null>(null);

  function patchFitment(key: number, patch: Partial<FitmentRow>) {
    setFitments((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }
  function patchXref(key: number, patch: Partial<XrefRow>) {
    setXrefs((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function validate(): CatalogueItemInput | string {
    if (!reference.trim()) return "La référence est obligatoire.";
    if (!designation.trim()) return "La désignation est obligatoire.";

    const money = (v: string, label: string): string | null | Error => {
      const t = v.trim().replace(",", ".");
      if (!t) return null;
      const n = Number(t);
      if (!Number.isFinite(n) || n < 0) return new Error(`${label} invalide.`);
      return n.toFixed(2);
    };
    const priceVal = money(price, "Prix de vente");
    if (priceVal instanceof Error) return priceVal.message;
    const purchaseVal = money(purchasePrice, "Prix d'achat");
    if (purchaseVal instanceof Error) return purchaseVal.message;
    const stockNum = Number(stock.trim() || "0");
    if (!item && (!Number.isInteger(stockNum) || stockNum < 0))
      return "Le stock initial doit être un entier positif.";
    let delay: number | null = null;
    if (deliveryDays.trim()) {
      delay = Number(deliveryDays);
      if (!Number.isInteger(delay) || delay < 0 || delay > 365)
        return "Le délai de livraison doit être compris entre 0 et 365 jours.";
    }
    if (published && priceVal === null)
      return "Une fiche publiée doit avoir un prix de vente pour être commandable.";

    if (condition !== "new" && !grade) return "Indiquez le grade de la pièce d'occasion (A, B ou C).";
    let warrantyDays: number | null = null;
    if (warranty.trim()) {
      warrantyDays = Number(warranty);
      if (!Number.isInteger(warrantyDays) || warrantyDays < 1 || warrantyDays > 1825)
        return "La garantie doit être comprise entre 1 et 1 825 jours.";
    }
    const tierInputs: { min_qty: number; price: string }[] = [];
    for (const [i, t] of tiers.entries()) {
      if (!t.min_qty.trim() && !t.price.trim()) continue;
      const q = Number(t.min_qty);
      const pr = Number(t.price.replace(",", "."));
      if (!Number.isInteger(q) || q < 2) return `Palier pro n°${i + 1} : quantité minimale entière, au moins 2.`;
      if (!Number.isFinite(pr) || pr <= 0) return `Palier pro n°${i + 1} : prix invalide.`;
      if (priceVal && pr > Number(priceVal)) return `Palier pro n°${i + 1} : le prix pro dépasse le prix public.`;
      tierInputs.push({ min_qty: q, price: pr.toFixed(2) });
    }
    tierInputs.sort((a, b) => a.min_qty - b.min_qty);
    if (tierInputs.length && priceVal === null) return "Renseignez le prix public avant les prix pro.";

    const seenSpecs = new Set<string>();
    const specInputs: CatalogueSpec[] = [];
    for (const [i, sp] of specs.entries()) {
      const label = sp.label.trim();
      const value = sp.value.trim();
      if (!label && !value) continue; // ligne vide ignorée
      if (!label || !value)
        return `Caractéristique n°${i + 1} : le libellé et la valeur sont obligatoires.`;
      if (seenSpecs.has(label.toLowerCase()))
        return `Caractéristique « ${label} » en double.`;
      seenSpecs.add(label.toLowerCase());
      specInputs.push({ label, value });
    }
    if (specInputs.length > 40) return "40 caractéristiques au maximum.";

    const seenModels = new Set<string>();
    const fitmentInputs: CatalogueItemInput["fitments"] = [];
    for (const [i, f] of fitments.entries()) {
      const n = i + 1;
      if (!f.vehicle_model_id) return `Compatibilité n°${n} : choisissez un modèle.`;
      if (seenModels.has(f.vehicle_model_id))
        return `Compatibilité n°${n} : ce modèle est déjà dans la liste.`;
      seenModels.add(f.vehicle_model_id);
      const yf = parseYear(f.year_from);
      const yt = parseYear(f.year_to);
      if (yf === "invalid" || yt === "invalid")
        return `Compatibilité n°${n} : année invalide (1950–2100).`;
      if (yf && yt && yf > yt)
        return `Compatibilité n°${n} : l'année de début dépasse l'année de fin.`;
      fitmentInputs.push({
        vehicle_model_id: f.vehicle_model_id,
        year_from: yf,
        year_to: yt,
        engine: f.engine.trim() || null,
        notes: f.notes.trim() || null,
      });
    }

    const seenXrefs = new Set<string>();
    const xrefInputs: CatalogueItemInput["cross_references"] = [];
    for (const [i, x] of xrefs.entries()) {
      const n = i + 1;
      // Ligne entièrement vide : ignorée.
      if (!x.brand.trim() && !x.reference.trim() && !x.notes.trim()) continue;
      if (!x.brand.trim() || !x.reference.trim())
        return `Référence équivalente n°${n} : marque et référence sont obligatoires.`;
      const k = `${x.brand.trim().toLowerCase()}|${x.reference.trim().toLowerCase()}`;
      if (seenXrefs.has(k)) return `Référence équivalente n°${n} : doublon.`;
      seenXrefs.add(k);
      xrefInputs.push({
        brand: x.brand.trim(),
        reference: x.reference.trim(),
        kind: x.kind,
        notes: x.notes.trim() || null,
      });
    }

    return {
      reference: reference.trim(),
      designation: designation.trim(),
      manufacturer: manufacturer.trim() || null,
      category: category.trim() || null,
      description: description.trim() || null,
      notes: notes.trim() || null,
      price: priceVal,
      purchase_price: purchaseVal,
      // Le stock d'une fiche existante se modifie par ajustement (atomique), pas ici.
      ...(item ? {} : { stock_quantity: stockNum }),
      delivery_days: delay,
      is_published: published,
      condition,
      condition_grade: condition === "new" ? null : (grade as ConditionGrade),
      condition_notes: condition === "new" ? null : conditionNotes.trim() || null,
      warranty_days: warrantyDays,
      price_tiers: tierInputs,
      part_id: part?.id ?? null,
      specs: specInputs,
      fitments: fitmentInputs,
      cross_references: xrefInputs,
    };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = validate();
    if (typeof body === "string") {
      setError(body);
      return;
    }
    setBusy(true);
    try {
      const saved = item
        ? await api.updateCatalogueItem(item.id, body)
        : await api.createCatalogueItem(body);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Enregistrement impossible.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setBusy(false);
    }
  }

  // Suggestions pour la marque des références équivalentes : fabricants connus + marques véhicules.
  const xrefBrandSuggestions = Array.from(
    new Set([
      ...(facets.data?.manufacturers ?? []),
      ...vehicles.brands.map((b) => b.name),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  return (
    <form onSubmit={submit} className="cat-form">
      {error && <ErrorBox message={error} />}
      {vehicles.error && <ErrorBox message={vehicles.error} />}

      {/* ---------- Identification ---------- */}
      <section className="card card-pad cat-section">
        <div className="cat-section-title">Identification</div>
        <div className="form-grid cat-grid-3">
          <div className="field">
            <label>
              Référence <span className="required">*</span>
            </label>
            <input
              className="input mono"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="ex. 04465-0K290"
              autoFocus={!item}
              maxLength={120}
            />
          </div>
          <div className="field cat-span-2">
            <label>
              Désignation <span className="required">*</span>
            </label>
            <input
              className="input"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="ex. Plaquettes de frein avant"
              maxLength={255}
            />
          </div>
          <div className="field">
            <label>Fabricant</label>
            <input
              className="input"
              list="cat-manufacturers"
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
              placeholder="Bosch, Valeo, origine…"
              maxLength={120}
            />
            <datalist id="cat-manufacturers">
              {facets.data?.manufacturers.map((m) => <option key={m} value={m} />)}
            </datalist>
          </div>
          <div className="field">
            <label>Catégorie</label>
            <input
              className="input"
              list="cat-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Freinage, filtration…"
              maxLength={120}
            />
            <datalist id="cat-categories">
              {facets.data?.categories.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div className="field">
            <label>Pièce du stock liée</label>
            <PartPicker value={part} onChange={setPart} />
          </div>
        </div>
        <div className="form-grid cat-grid-2" style={{ marginTop: 12 }}>
          <div className="field">
            <label>Description</label>
            <textarea
              className="input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Présentation, conseils de montage…"
            />
          </div>
          <div className="field">
            <label>Notes internes</label>
            <textarea
              className="input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* ---------- Caractéristiques ---------- */}
      <section className="card card-pad cat-section">
        <div className="cat-section-head">
          <div>
            <div className="cat-section-title">Caractéristiques techniques</div>
            <div className="muted cat-section-sub">
              Affichées aux clients sur la fiche produit de la boutique.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSpecs((r) => [...r, newSpecRow()])}
          >
            + Ajouter une caractéristique
          </button>
        </div>
        <SpecsEditor rows={specs} onChange={setSpecs} />
      </section>

      {/* ---------- État & garantie ---------- */}
      <section className="card card-pad cat-section">
        <div className="cat-section-title">État &amp; garantie</div>
        <div className="muted cat-section-sub">
          Indispensable pour les pièces de casse : le client voit l&apos;état et le grade avant d&apos;acheter.
        </div>
        <div className="cond-choices" role="radiogroup" aria-label="État de la pièce">
          {(["new", "used", "refurbished"] as const).map((c) => (
            <label key={c} className={"cond-choice" + (condition === c ? " active" : "")}>
              <input type="radio" name="condition" checked={condition === c} onChange={() => setCondition(c)} />
              <strong>{CONDITION_LABELS[c]}</strong>
              <span className="muted">{CONDITION_HINTS[c]}</span>
            </label>
          ))}
        </div>
        {condition !== "new" && (
          <div className="form-grid" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)", marginTop: 12 }}>
            <div className="field">
              <label>Grade</label>
              <select className="select" value={grade} onChange={(e) => setGrade(e.target.value as ConditionGrade | "")}>
                <option value="">— Choisir —</option>
                {(["A", "B", "C"] as const).map((g) => (
                  <option key={g} value={g}>
                    {g} — {GRADE_LABELS[g]}
                  </option>
                ))}
              </select>
              {grade && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{GRADE_HINTS[grade]}</div>}
            </div>
            <div className="field">
              <label>Précisions sur l&apos;état (visibles par le client)</label>
              <input
                className="input"
                maxLength={300}
                placeholder="ex. Démontée sur Toyota Corolla 2016, 85 000 km, testée sur banc"
                value={conditionNotes}
                onChange={(e) => setConditionNotes(e.target.value)}
              />
            </div>
          </div>
        )}
        <div className="field" style={{ marginTop: 12, maxWidth: 420 }}>
          <label>Garantie fonctionnement</label>
          <div className="row-flex" style={{ gap: 6, flexWrap: "wrap" }}>
            {WARRANTY_PRESETS.map((w) => (
              <button
                key={w.label}
                type="button"
                className={"cr-filter" + (warranty === w.days ? " active" : "")}
                onClick={() => setWarranty(w.days)}
              >
                {w.label}
              </button>
            ))}
            <input
              className="input num"
              style={{ width: 90 }}
              type="number"
              min={1}
              max={1825}
              placeholder="jours"
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              aria-label="Garantie en jours"
            />
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            Une pièce défectueuse peut être retournée pendant toute la durée de la garantie.
          </div>
        </div>
      </section>

      {/* ---------- Vente & stock ---------- */}
      <section className="card card-pad cat-section">
        <div className="cat-section-head">
          <div>
            <div className="cat-section-title">Vente &amp; stock</div>
            <div className="muted cat-section-sub">
              Une fiche publiée est visible des clients dans la boutique ; sans prix, elle n&apos;est
              pas commandable.
            </div>
          </div>
          <label className="cat-switch">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />
            <span className="cat-switch-track" aria-hidden="true" />
            <span>{published ? "Publiée en boutique" : "Non publiée"}</span>
          </label>
        </div>
        <div className="form-grid cat-grid-4">
          <div className="field">
            <label>Prix de vente HT (FCFA)</label>
            <input
              className="input num"
              inputMode="decimal"
              placeholder="—"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Prix d&apos;achat (FCFA)</label>
            <input
              className="input num"
              inputMode="decimal"
              placeholder="—"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
            />
          </div>
          <div className="field">
            <label>{item ? "Stock" : "Stock initial"}</label>
            {item ? (
              <div className="cat-readonly">
                {item.stock_quantity}
                <span className="muted"> — ajustable depuis la fiche</span>
              </div>
            ) : (
              <input
                className="input num"
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
              />
            )}
          </div>
          <div className="field">
            <label>Délai de livraison (jours)</label>
            <input
              className="input num"
              type="number"
              min={0}
              max={365}
              placeholder="—"
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(e.target.value)}
            />
          </div>
        </div>
        {price.trim() && purchasePrice.trim() && (
          <MarginHint price={price} purchase={purchasePrice} />
        )}

        <div className="tier-editor">
          <div className="tier-editor-head">
            <div>
              <strong>Prix pro par quantité</strong>{" "}
              <span className="muted">(HT — garages et flottes validés uniquement)</span>
            </div>
            {tiers.length < 5 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const last = tiers[tiers.length - 1];
                  setTiers([
                    ...tiers,
                    { key: ++tierKey, min_qty: last ? String(Number(last.min_qty || 0) * 2 || 10) : "5", price: "" },
                  ]);
                }}
              >
                + Palier
              </button>
            )}
          </div>
          {tiers.length === 0 ? (
            <div className="muted" style={{ fontSize: 12.5 }}>
              Aucun palier : les comptes pro paient le prix public. Ex. dès 5 pièces −8 %, dès 20 pièces −15 %.
            </div>
          ) : (
            tiers.map((t, i) => {
              const pct =
                price.trim() && t.price.trim()
                  ? Math.round((1 - Number(t.price.replace(",", ".")) / Number(price.replace(",", "."))) * 100)
                  : null;
              return (
                <div key={t.key} className="tier-row">
                  <span>Dès</span>
                  <input
                    className="input num"
                    type="number"
                    min={2}
                    value={t.min_qty}
                    aria-label={`Quantité minimale du palier ${i + 1}`}
                    onChange={(e) => setTiers(tiers.map((x) => (x.key === t.key ? { ...x, min_qty: e.target.value } : x)))}
                  />
                  <span>pièces :</span>
                  <input
                    className="input num"
                    inputMode="decimal"
                    placeholder="Prix HT"
                    value={t.price}
                    aria-label={`Prix HT du palier ${i + 1}`}
                    onChange={(e) => setTiers(tiers.map((x) => (x.key === t.key ? { ...x, price: e.target.value } : x)))}
                  />
                  <span className="muted">FCFA HT</span>
                  {pct != null && Number.isFinite(pct) && <span className={"tier-pct" + (pct <= 0 ? " bad" : "")}>−{pct} %</span>}
                  <button
                    type="button"
                    className="cat-row-remove"
                    aria-label="Retirer ce palier"
                    onClick={() => setTiers(tiers.filter((x) => x.key !== t.key))}
                  >
                    ×
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ---------- Compatibilités ---------- */}
      <section className="card card-pad cat-section">
        <div className="cat-section-head">
          <div>
            <div className="cat-section-title">Compatibilités véhicules</div>
            <div className="muted cat-section-sub">
              Aucune ligne = pièce universelle (tous véhicules).
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setFitments((r) => [...r, emptyFitment()])}
            disabled={vehicles.loading}
          >
            + Ajouter un véhicule
          </button>
        </div>

        {fitments.length > 0 && (
          <div className="table-wrap">
            <table className="lines-table cat-edit-table">
              <thead>
                <tr>
                  <th style={{ width: "18%" }}>Marque</th>
                  <th style={{ width: "20%" }}>Modèle</th>
                  <th style={{ width: 90 }}>De</th>
                  <th style={{ width: 90 }}>À</th>
                  <th>Motorisation</th>
                  <th>Notes</th>
                  <th style={{ width: 36 }}></th>
                </tr>
              </thead>
              <tbody>
                {fitments.map((f) => (
                  <tr key={f.key}>
                    <td>
                      <select
                        className="select"
                        value={f.brand_id}
                        onChange={(e) =>
                          e.target.value === NEW_OPTION
                            ? setQuickAdd({ rowKey: f.key, brandId: null })
                            : patchFitment(f.key, { brand_id: e.target.value, vehicle_model_id: "" })
                        }
                      >
                        <option value="">Marque…</option>
                        {vehicles.brands.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                        <option value={NEW_OPTION}>＋ Autre marque…</option>
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={f.vehicle_model_id}
                        disabled={!f.brand_id}
                        onChange={(e) =>
                          e.target.value === NEW_OPTION
                            ? setQuickAdd({ rowKey: f.key, brandId: f.brand_id })
                            : patchFitment(f.key, { vehicle_model_id: e.target.value })
                        }
                      >
                        <option value="">Modèle…</option>
                        {vehicles.modelsOf(f.brand_id).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                        <option value={NEW_OPTION}>＋ Autre modèle…</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="input num"
                        type="number"
                        min={1950}
                        max={2100}
                        placeholder="—"
                        value={f.year_from}
                        onChange={(e) => patchFitment(f.key, { year_from: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input num"
                        type="number"
                        min={1950}
                        max={2100}
                        placeholder={String(CURRENT_YEAR)}
                        value={f.year_to}
                        onChange={(e) => patchFitment(f.key, { year_to: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        placeholder="ex. 1.5T essence"
                        maxLength={120}
                        value={f.engine}
                        onChange={(e) => patchFitment(f.key, { engine: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        maxLength={255}
                        value={f.notes}
                        onChange={(e) => patchFitment(f.key, { notes: e.target.value })}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cat-row-remove"
                        aria-label="Retirer"
                        onClick={() => setFitments((r) => r.filter((x) => x.key !== f.key))}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {fitments.length === 0 && (
          <div className="cat-universal-hint">
            <span className="badge accent">Universelle</span> Cette pièce s&apos;adapte à tous
            les véhicules.
          </div>
        )}
      </section>

      {/* ---------- Références équivalentes ---------- */}
      <section className="card card-pad cat-section">
        <div className="cat-section-head">
          <div>
            <div className="cat-section-title">Références équivalentes</div>
            <div className="muted cat-section-sub">
              Références d&apos;origine constructeur ou d&apos;autres fabricants, utilisées aussi
              par la recherche.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setXrefs((r) => [...r, emptyXref()])}
          >
            + Ajouter une référence
          </button>
        </div>

        {xrefs.length > 0 && (
          <div className="table-wrap">
            <table className="lines-table cat-edit-table">
              <thead>
                <tr>
                  <th style={{ width: "22%" }}>Marque / fabricant</th>
                  <th style={{ width: "24%" }}>Référence</th>
                  <th style={{ width: 160 }}>Type</th>
                  <th>Notes</th>
                  <th style={{ width: 36 }}></th>
                </tr>
              </thead>
              <tbody>
                {xrefs.map((x) => (
                  <tr key={x.key}>
                    <td>
                      <input
                        className="input"
                        list="cat-xref-brands"
                        maxLength={120}
                        value={x.brand}
                        onChange={(e) => patchXref(x.key, { brand: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input mono"
                        maxLength={120}
                        value={x.reference}
                        onChange={(e) => patchXref(x.key, { reference: e.target.value })}
                      />
                    </td>
                    <td>
                      <select
                        className="select"
                        value={x.kind}
                        onChange={(e) => patchXref(x.key, { kind: e.target.value as CrossRefKind })}
                      >
                        {XREF_KINDS.map((k) => (
                          <option key={k} value={k}>
                            {XREF_KIND_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        maxLength={255}
                        value={x.notes}
                        onChange={(e) => patchXref(x.key, { notes: e.target.value })}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cat-row-remove"
                        aria-label="Retirer"
                        onClick={() => setXrefs((r) => r.filter((y) => y.key !== x.key))}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <datalist id="cat-xref-brands">
              {xrefBrandSuggestions.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
        )}
      </section>

      <div className="cat-form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Annuler
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Enregistrement…" : item ? "Enregistrer les modifications" : "Créer la fiche"}
        </button>
      </div>
      {quickAdd && (
        <VehicleQuickAdd
          brand={vehicles.brands.find((b) => b.id === quickAdd.brandId) ?? null}
          brands={vehicles.brands}
          onClose={() => setQuickAdd(null)}
          onCreated={(brandId, modelId) => {
            patchFitment(quickAdd.rowKey, { brand_id: brandId, vehicle_model_id: modelId });
            setQuickAdd(null);
            vehicles.reload();
          }}
        />
      )}
    </form>
  );
}

function MarginHint({ price, purchase }: { price: string; purchase: string }) {
  const p = Number(price.replace(",", "."));
  const a = Number(purchase.replace(",", "."));
  if (!Number.isFinite(p) || !Number.isFinite(a)) return null;
  const margin = p - a;
  const rate = a > 0 ? (margin / a) * 100 : null;
  return (
    <div className="cat-margin-hint">
      Marge unitaire HT :{" "}
      <strong style={{ color: margin >= 0 ? "var(--success)" : "var(--danger)" }}>
        {formatFCFA(margin)}
      </strong>
      {rate != null && <span className="muted"> ({rate.toFixed(1)} % du prix d&apos;achat)</span>}
    </div>
  );
}

// Recherche serveur d'une pièce du stock (le stock peut être volumineux).
function PartPicker({
  value,
  onChange,
}: {
  value: LinkedPart;
  onChange: (p: LinkedPart) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PartDetail[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    let active = true;
    setLoading(true);
    const t = setTimeout(() => {
      api
        .listParts({ search: q, limit: 8 })
        .then((res) => active && setResults(res.items))
        .catch(() => active && setResults([]))
        .finally(() => active && setLoading(false));
    }, 300);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (value) {
    return (
      <div className="cat-part-selected">
        <span className="mono">{value.reference}</span>
        <span className="cat-part-desig">{value.designation}</span>
        <button
          type="button"
          className="cat-row-remove"
          aria-label="Délier la pièce"
          onClick={() => onChange(null)}
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <div className="cat-part-picker" ref={wrapRef}>
      <input
        className="input"
        placeholder="Rechercher dans le stock…"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />
      {open && query.trim() && (
        <div className="cat-part-panel">
          {loading && <div className="cat-part-empty">Recherche…</div>}
          {!loading && results.length === 0 && (
            <div className="cat-part-empty">Aucune pièce trouvée</div>
          )}
          {!loading &&
            results.map((p) => (
              <button
                type="button"
                key={p.id}
                className="cat-part-option"
                onClick={() => {
                  onChange({ id: p.id, reference: p.reference, designation: p.designation });
                  setQuery("");
                  setOpen(false);
                }}
              >
                <span className="mono">{p.reference}</span>
                <span className="cat-part-desig">{p.designation}</span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
