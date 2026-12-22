"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { formatDate, formatFCFA } from "@/lib/format";
import type { CatalogueFitment, CatalogueItem } from "@/lib/types";
import { ConfirmDialog, EmptyState, ErrorBox, Loading, Modal, useToast } from "@/components/ui";
import { VAT_RATE } from "@/lib/company";
import { PhotoManager } from "@/components/catalogue/PhotoManager";
import { PriceTierTable, conditionText, warrantyText } from "@/components/shop/PartCondition";
import { XREF_KIND_LABELS, formatYears } from "@/components/catalogue/shared";
import { SpecsTable } from "@/components/catalogue/SpecsEditor";

export default function CatalogueItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const item = useAsync(() => api.getCatalogueItem(id), [id]);
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);

  async function togglePublished() {
    if (!item.data) return;
    const next = !item.data.is_published;
    if (next && item.data.price == null) {
      toast.push("Renseignez un prix de vente avant de publier la fiche.", "error");
      return;
    }
    setPublishBusy(true);
    try {
      await api.updateCatalogueItem(item.data.id, { is_published: next });
      toast.push(next ? "Fiche publiée en boutique." : "Fiche retirée de la boutique.", "success");
      item.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setPublishBusy(false);
    }
  }

  // Compatibilités regroupées par marque (déjà triées par le backend).
  const fitmentGroups = useMemo(() => {
    const groups: { brand: string; rows: CatalogueFitment[] }[] = [];
    for (const f of item.data?.fitments ?? []) {
      const brand = f.brand_name ?? "—";
      const last = groups[groups.length - 1];
      if (last && last.brand === brand) last.rows.push(f);
      else groups.push({ brand, rows: [f] });
    }
    return groups;
  }, [item.data]);

  async function confirmDelete() {
    if (!item.data) return;
    setDeleteBusy(true);
    try {
      await api.deleteCatalogueItem(item.data.id);
      toast.push(`Fiche ${item.data.reference} supprimée.`, "success");
      router.replace("/catalogue");
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Suppression impossible.", "error");
      setDeleteBusy(false);
    }
  }

  const d = item.data;

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ marginBottom: 4 }}>
            <Link href="/catalogue" className="btn-link" style={{ paddingLeft: 0 }}>
              ← Fiches pièces
            </Link>
          </div>
          <h1 className="mono">{d ? d.reference : "Fiche"}</h1>
          {d && <div className="sub">{d.designation}</div>}
        </div>
        {d && (
          <div className="row-flex" style={{ gap: 8 }}>
            <button className="btn btn-danger" onClick={() => setDeleting(true)}>
              Supprimer
            </button>
            <Link href={`/catalogue/${d.id}/modifier`} className="btn btn-primary">
              Modifier
            </Link>
          </div>
        )}
      </div>

      {item.error && <ErrorBox message={item.error} />}
      {item.loading && !d && <Loading />}

      {d && (
        <>
          <div className="cat-detail-top">
            <PhotoManager itemId={d.id} photos={d.photos} onChanged={item.reload} />

            <div className="card card-pad cat-identity">
              <div className="detail-grid">
                <Field label="Référence" value={d.reference} mono />
                <Field label="Fabricant" value={d.manufacturer} />
                <Field label="Catégorie" value={d.category} />
                <div>
                  <div className="cat-field-label">Compatibilité</div>
                  <div className="cat-field-value">
                    {d.is_universal ? (
                      <span className="badge accent">Universelle</span>
                    ) : (
                      `${d.fitments.length} modèle${d.fitments.length > 1 ? "s" : ""}`
                    )}
                  </div>
                </div>
              </div>

              <div className="cat-field-block">
                <div className="cat-sale-head">
                  <div className="cat-field-label">Vente &amp; stock</div>
                  <label className="cat-switch">
                    <input
                      type="checkbox"
                      checked={d.is_published}
                      disabled={publishBusy}
                      onChange={togglePublished}
                    />
                    <span className="cat-switch-track" aria-hidden="true" />
                    <span>{d.is_published ? "Publiée en boutique" : "Non publiée"}</span>
                  </label>
                </div>
                <div className="detail-grid" style={{ marginTop: 8 }}>
                  <Field label="Prix de vente HT" value={d.price != null ? formatFCFA(d.price) : null} />
                  <Field
                    label="Prix d'achat"
                    value={d.purchase_price != null ? formatFCFA(d.purchase_price) : null}
                  />
                  <Field
                    label="Marge unitaire"
                    value={
                      d.price != null && d.purchase_price != null
                        ? formatFCFA(Number(d.price) - Number(d.purchase_price))
                        : null
                    }
                  />
                  <div>
                    <div className="cat-field-label">Stock</div>
                    <div className="cat-field-value cat-stock-line">
                      <span className={"cat-stock" + (d.stock_quantity <= 0 ? " out" : "")}>
                        {d.stock_quantity <= 0 ? "Rupture" : d.stock_quantity}
                      </span>
                      <button className="btn-link" onClick={() => setAdjusting(true)}>
                        Ajuster
                      </button>
                    </div>
                  </div>
                  <Field
                    label="Délai de livraison"
                    value={
                      d.delivery_days != null
                        ? d.delivery_days === 0
                          ? "Immédiat"
                          : `${d.delivery_days} jour${d.delivery_days > 1 ? "s" : ""}`
                        : null
                    }
                  />
                  <Field label="État" value={conditionText(d.condition, d.condition_grade) + (d.condition_notes ? ` — ${d.condition_notes}` : "")} />
                  <Field label="Garantie" value={warrantyText(d.warranty_days)} />
                </div>
                {d.price_tiers.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <PriceTierTable
                      tiers={d.price_tiers}
                      retailTtc={d.price != null ? String(Math.round(Number(d.price) * (1 + VAT_RATE))) : null}
                    />
                  </div>
                )}
              </div>

              <div className="cat-field-block">
                <div className="cat-field-label spec-block-head">
                  <span>Caractéristiques techniques ({d.specs.length})</span>
                  <Link href={`/catalogue/${d.id}/modifier`} className="btn-link" style={{ padding: 0 }}>
                    {d.specs.length ? "Modifier" : "+ Ajouter"}
                  </Link>
                </div>
                {d.specs.length === 0 ? (
                  <div className="muted" style={{ fontSize: 13 }}>
                    Aucune caractéristique renseignée. Elles s&apos;affichent aux clients sur la fiche
                    boutique.
                  </div>
                ) : (
                  <div className="spec-card spec-inline">
                    <SpecsTable specs={d.specs} />
                  </div>
                )}
              </div>

              <div className="cat-field-block">
                <div className="cat-field-label">Pièce du stock liée</div>
                {d.part ? (
                  <Link href={`/pieces/${d.part.id}`} className="cat-linked-part">
                    <span className="mono">{d.part.reference}</span>
                    <span>{d.part.designation}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ) : (
                  <div className="muted">Aucune</div>
                )}
              </div>

              {d.description && (
                <div className="cat-field-block">
                  <div className="cat-field-label">Description</div>
                  <div className="cat-prose">{d.description}</div>
                </div>
              )}
              {d.notes && (
                <div className="cat-field-block">
                  <div className="cat-field-label">Notes internes</div>
                  <div className="cat-prose">{d.notes}</div>
                </div>
              )}

              <div className="cat-timestamps muted">
                Créée le {formatDate(d.created_at)} · mise à jour le {formatDate(d.updated_at)}
              </div>
            </div>
          </div>

          <section className="cat-detail-section">
            <h2 className="cat-h2">
              Compatibilités véhicules
              <span className="badge">{d.fitments.length}</span>
            </h2>
            {d.is_universal ? (
              <div className="card">
                <EmptyState
                  message="Pièce universelle"
                  hint="Aucune restriction de véhicule : elle s'adapte à tous les modèles."
                />
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: "18%" }}>Marque</th>
                      <th>Modèle</th>
                      <th>Années</th>
                      <th>Motorisation</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fitmentGroups.map((g) =>
                      g.rows.map((f, i) => (
                        <tr key={f.id}>
                          {i === 0 && (
                            <td rowSpan={g.rows.length} className="cat-brand-cell">
                              {g.brand}
                            </td>
                          )}
                          <td style={{ fontWeight: 600 }}>{f.vehicle_model_name}</td>
                          <td className="nowrap">{formatYears(f.year_from, f.year_to)}</td>
                          <td>{f.engine || <span className="muted">—</span>}</td>
                          <td>{f.notes || <span className="muted">—</span>}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="cat-detail-section">
            <h2 className="cat-h2">
              Références équivalentes
              <span className="badge">{d.cross_references.length}</span>
            </h2>
            {d.cross_references.length === 0 ? (
              <div className="card">
                <EmptyState
                  message="Aucune référence équivalente"
                  hint="Ajoutez les références OEM ou d'autres fabricants via « Modifier »."
                />
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Marque / fabricant</th>
                      <th>Référence</th>
                      <th>Type</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.cross_references.map((x) => (
                      <tr key={x.id}>
                        <td style={{ fontWeight: 600 }}>{x.brand}</td>
                        <td className="mono">{x.reference}</td>
                        <td>
                          <span className={"cat-kind cat-kind-" + x.kind}>
                            {XREF_KIND_LABELS[x.kind]}
                          </span>
                        </td>
                        <td>{x.notes || <span className="muted">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {adjusting && (
            <StockDialog
              item={d}
              onClose={() => setAdjusting(false)}
              onDone={() => {
                setAdjusting(false);
                item.reload();
              }}
            />
          )}

          {deleting && (
            <ConfirmDialog
              title="Supprimer la fiche"
              message={`Supprimer la fiche ${d.reference} ? Ses compatibilités, références équivalentes et photos seront supprimées. La pièce du stock liée n'est pas affectée.`}
              onConfirm={confirmDelete}
              onCancel={() => setDeleting(false)}
              busy={deleteBusy}
            />
          )}
        </>
      )}
    </>
  );
}

function Field({ label, value, mono }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div>
      <div className="cat-field-label">{label}</div>
      <div className={"cat-field-value" + (mono ? " mono" : "")}>
        {value || <span className="muted">—</span>}
      </div>
    </div>
  );
}

type StockMode = "in" | "out" | "set";

function StockDialog({
  item,
  onClose,
  onDone,
}: {
  item: CatalogueItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<StockMode>("in");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const n = Number(qty);
  const valid = qty.trim() !== "" && Number.isInteger(n) && n >= 0 && (mode === "set" || n > 0);
  const preview = !valid
    ? null
    : mode === "in"
      ? item.stock_quantity + n
      : mode === "out"
        ? item.stock_quantity - n
        : n;

  async function submit() {
    setError(null);
    if (!valid) {
      setError("Saisissez une quantité entière valide.");
      return;
    }
    if (preview != null && preview < 0) {
      setError("Le stock ne peut pas devenir négatif.");
      return;
    }
    setBusy(true);
    try {
      await api.adjustCatalogueStock(
        item.id,
        mode === "set" ? { set_to: n } : { delta: mode === "in" ? n : -n },
      );
      toast.push("Stock mis à jour.", "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Mise à jour impossible.");
      setBusy(false);
    }
  }

  const labels: Record<StockMode, string> = {
    in: "Réception (+)",
    out: "Sortie (−)",
    set: "Inventaire (=)",
  };

  return (
    <Modal
      title="Ajuster le stock"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !valid}>
            {busy ? "…" : "Valider"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="cat-seg" role="radiogroup">
        {(Object.keys(labels) as StockMode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            className={mode === m ? "active" : ""}
            onClick={() => setMode(m)}
          >
            {labels[m]}
          </button>
        ))}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label>{mode === "set" ? "Quantité comptée" : "Quantité"}</label>
        <input
          className="input num"
          type="number"
          min={0}
          autoFocus
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      </div>
      <p className="muted" style={{ fontSize: 12.5, marginBottom: 0 }}>
        Stock actuel : <strong>{item.stock_quantity}</strong>
        {preview != null && (
          <>
            {" "}
            → après ajustement :{" "}
            <strong style={{ color: preview < 0 ? "var(--danger)" : undefined }}>{preview}</strong>
          </>
        )}
      </p>
    </Modal>
  );
}
