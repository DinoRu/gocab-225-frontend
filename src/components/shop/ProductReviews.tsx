"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { OrderProductReview, ProductReview, ProductReviewsPage } from "@/lib/types";
import { ErrorBox, Loading, Modal, useToast } from "@/components/ui";
import { Appreciation, StarInput, Stars } from "@/components/shop/Reviews";

const LIMIT = 5;

function fmt(n: number): string {
  return n.toFixed(1).replace(".", ",");
}

/** Note compacte « ★★★★☆ 4,3 (12) » pour les cartes et l'en-tête de la fiche. */
export function RatingInline({
  avg,
  count,
  onClick,
  size = 14,
  showEmpty,
  withLabel,
}: {
  avg: string | number | null | undefined;
  count: number | undefined;
  onClick?: () => void;
  size?: number;
  showEmpty?: boolean;
  /** Affiche l'appréciation (« Très satisfaisant »…) : en-tête de la fiche produit. */
  withLabel?: boolean;
}) {
  if (!count || avg == null) {
    return showEmpty ? (
      <span className="pr-inline muted" style={{ fontSize: size - 1 }}>
        Pas encore d&apos;avis
      </span>
    ) : null;
  }
  const v = Number(avg);
  const content = (
    <>
      <Stars value={v} size={size} />
      <strong>{fmt(v)}</strong>
      {withLabel && <Appreciation value={v} size="sm" />}
      <span className="muted">({count} avis)</span>
    </>
  );
  return onClick ? (
    <button type="button" className="pr-inline pr-inline-btn" style={{ fontSize: size - 1 }} onClick={onClick}>
      {content}
    </button>
  ) : (
    <span className="pr-inline" style={{ fontSize: size - 1 }} title={`${fmt(v)} sur 5 · ${count} avis`}>
      {content}
    </span>
  );
}

/** Saisie / modification de l'avis du client sur une pièce. */
export function ProductReviewDialog({
  itemId,
  designation,
  initial,
  initialRating,
  onClose,
  onSaved,
}: {
  itemId: string;
  designation: string;
  initial?: ProductReview | null;
  initialRating?: number | null;
  onClose: () => void;
  onSaved: (r: ProductReview) => void;
}) {
  const [rating, setRating] = useState<number | null>(initial?.rating ?? initialRating ?? null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [vehicle, setVehicle] = useState(initial?.vehicle ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!rating) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.saveProductReview(itemId, {
        rating,
        title: title.trim() || null,
        comment: comment.trim() || null,
        vehicle: vehicle.trim() || null,
      });
      onSaved(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Envoi impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={initial ? "Modifier mon avis" : "Donner mon avis sur la pièce"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !rating}>
            {busy ? "…" : initial ? "Enregistrer" : "Publier mon avis"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
        {designation}
      </div>
      <div className="rv-main" style={{ marginBottom: 10 }}>
        <div className="rv-q">Votre note *</div>
        <StarInput value={rating} onChange={setRating} label="Note de la pièce" size={32} />
      </div>
      <div className="field">
        <label htmlFor="pr-title">Titre</label>
        <input
          id="pr-title"
          className="input"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="ex. Pièce d'origine, montage facile"
        />
      </div>
      <div className="field">
        <label htmlFor="pr-comment">Votre avis</label>
        <textarea
          id="pr-comment"
          className="input"
          rows={4}
          maxLength={3000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Qualité, compatibilité, durée de vie…"
        />
      </div>
      <div className="field">
        <label htmlFor="pr-vehicle">Monté sur (facultatif)</label>
        <input
          id="pr-vehicle"
          className="input"
          maxLength={120}
          value={vehicle}
          onChange={(e) => setVehicle(e.target.value)}
          placeholder="ex. Suzuki Dzire 2021"
        />
      </div>
      <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
        Votre avis est public, signé de votre prénom et de l&apos;initiale de votre nom, avec la mention « Achat
        vérifié ». <strong>Une fois publié, il ne pourra plus être modifié ni supprimé.</strong>
      </p>
    </Modal>
  );
}

function ReviewItem({ r }: { r: ProductReview }) {
  return (
    <article className={"pr-item" + (r.mine ? " mine" : "")}>
      <div className="pr-item-head">
        <Stars value={r.rating} size={15} />
        <Appreciation value={r.rating} size="sm" />
        {r.title && <strong>{r.title}</strong>}
      </div>
      <div className="pr-item-meta">
        <span>{r.author}</span>
        <span>· {formatDate(r.created_at)}</span>
        {r.verified && <span className="pr-verified">✓ Achat vérifié</span>}
        {r.vehicle && <span>· Monté sur {r.vehicle}</span>}
        {r.mine && <span className="pr-mine">Votre avis{r.is_hidden ? " (masqué par le vendeur)" : ""}</span>}
      </div>
      {r.comment && <p className="pr-comment">{r.comment}</p>}
      {r.admin_reply && (
        <div className="rv-reply">
          <div className="rv-reply-head">Réponse du vendeur</div>
          <div>{r.admin_reply}</div>
        </div>
      )}
    </article>
  );
}

/** Section « Avis clients » de la fiche produit : note, répartition, avis, et formulaire pour les acheteurs. */
export function ProductReviewsSection({
  productId,
  designation,
  onSummaryChange,
}: {
  productId: string;
  designation: string;
  onSummaryChange?: () => void;
}) {
  const toast = useToast();
  const [data, setData] = useState<ProductReviewsPage | null>(null);
  const [items, setItems] = useState<ProductReview[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [sort, setSort] = useState<"recent" | "best" | "worst">("recent");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const d = await api.productReviews(productId, { page: p, limit: LIMIT, rating: rating ?? undefined, sort });
        setData(d);
        setItems((prev) => (p === 1 ? d.items : [...prev, ...d.items]));
        setPage(p);
        setError(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.detail : "Avis indisponibles.");
      } finally {
        setLoading(false);
      }
    },
    [productId, rating, sort],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  const s = data?.summary;
  const max = s ? Math.max(1, ...Object.values(s.distribution)) : 1;
  const mine = data?.my_review ?? null;
  // Son propre avis est affiché à part, en tête.
  const others = items.filter((r) => !r.mine);

  return (
    <section id="avis" className="pr-section card">
      <h2 className="cat-h2" style={{ marginTop: 0 }}>
        Avis clients
      </h2>
      {error && <ErrorBox message={error} />}
      {!data ? (
        <Loading />
      ) : (
        <div className="pr-layout">
          <aside className="pr-summary">
            {s && s.count > 0 ? (
              <>
                <div className="pr-avg">
                  <span>{fmt(s.average ?? 0)}</span>
                  <small>/5</small>
                </div>
                <Stars value={s.average ?? 0} size={20} />
                <div style={{ marginTop: 6 }}>
                  <Appreciation value={s.average ?? 0} />
                </div>
                <div className="muted" style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
                  {s.count} avis d&apos;acheteurs vérifiés
                </div>
                <div className="rv-dist">
                  {[5, 4, 3, 2, 1].map((n) => {
                    const c = s.distribution[String(n)] ?? 0;
                    return (
                      <button
                        key={n}
                        type="button"
                        className={"rv-dist-row" + (rating === n ? " active" : "")}
                        onClick={() => setRating(rating === n ? null : n)}
                        disabled={!c && rating !== n}
                        title={`Voir les avis ${n} étoile${n > 1 ? "s" : ""}`}
                      >
                        <span>{n} ★</span>
                        <span className="rv-bar">
                          <span style={{ width: `${(c / max) * 100}%` }} />
                        </span>
                        <span className="num">{c}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="muted" style={{ fontSize: 13 }}>
                Aucun avis pour le moment.
              </div>
            )}
            {data.can_review && !mine && (
              <button className="btn btn-primary" style={{ marginTop: 12, width: "100%" }} onClick={() => setEditing(true)}>
                ★ Donner mon avis
              </button>
            )}
            {!data.can_review && !mine && (
              <p className="muted" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
                Seuls les clients ayant acheté et reçu cette pièce peuvent la noter.
              </p>
            )}
          </aside>

          <div className="pr-list">
            {mine && (
              <ReviewItem r={mine} />
            )}
            {s && s.count > 0 && (
              <div className="pr-toolbar">
                <span className="muted" style={{ fontSize: 12.5 }}>
                  {rating ? `${data.total} avis ${rating} étoile${rating > 1 ? "s" : ""}` : `${data.total} avis`}
                  {rating && (
                    <button className="btn-link" onClick={() => setRating(null)}>
                      Tout afficher
                    </button>
                  )}
                </span>
                <select
                  className="select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as typeof sort)}
                  aria-label="Trier les avis"
                >
                  <option value="recent">Plus récents</option>
                  <option value="best">Meilleures notes</option>
                  <option value="worst">Notes les plus basses</option>
                </select>
              </div>
            )}
            {others.map((r) => (
              <ReviewItem key={r.id} r={r} />
            ))}
            {data.page < data.pages && (
              <button className="btn" onClick={() => load(page + 1)} disabled={loading} style={{ alignSelf: "center" }}>
                {loading ? "…" : "Voir plus d'avis"}
              </button>
            )}
          </div>
        </div>
      )}

      {editing && (
        <ProductReviewDialog
          itemId={productId}
          designation={designation}
          initial={mine}
          onClose={() => setEditing(false)}
          onSaved={() => {
            toast.push(mine ? "Avis mis à jour." : "Merci ! Votre avis est publié.", "success");
            setEditing(false);
            onSummaryChange?.();
            void load(1);
          }}
        />
      )}
    </section>
  );
}

/** Commande livrée : le client note chacune des pièces reçues (avis publiés sur les fiches produit). */
export function OrderProductRatings({ orderId }: { orderId: string }) {
  const toast = useToast();
  const [rows, setRows] = useState<OrderProductReview[] | null>(null);
  const [editing, setEditing] = useState<{ itemId: string; designation: string; rating: number | null; initial: ProductReview | null } | null>(null);

  const load = useCallback(() => {
    api
      .orderProductReviews(orderId)
      .then(setRows)
      .catch(() => setRows([]));
  }, [orderId]);
  useEffect(load, [load]);

  if (!rows || rows.length === 0) return null;
  const done = rows.filter((r) => r.review).length;

  return (
    <div className="card card-pad" style={{ marginBottom: 16 }}>
      <div className="row-flex" style={{ justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
        <div className="cat-field-label">Notez les pièces reçues</div>
        <span className="muted" style={{ fontSize: 12 }}>
          {done}/{rows.length} notée{rows.length > 1 ? "s" : ""}
        </span>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 6 }}>
        Votre avis est publié sur la fiche de la pièce et aide les autres clients à choisir.
      </div>
      <div className="pr-rate-list">
        {rows.map((r) => (
          <div key={r.item_id} className="pr-rate-row">
            <div style={{ minWidth: 0 }}>
              <a href={`/boutique/produits/${r.item_id}#avis`} className="cat-source-link" style={{ fontWeight: 600 }}>
                {r.designation}
              </a>
              <div className="mono muted" style={{ fontSize: 11.5 }}>
                {r.reference}
              </div>
            </div>
            {r.review ? (
              <div className="row-flex" style={{ gap: 8 }} title="Avis publié">
                <Stars value={r.review.rating} size={16} />
                <span className="muted" style={{ fontSize: 12 }}>Publié</span>
              </div>
            ) : r.can_review ? (
              <StarInput
                value={null}
                size={22}
                label={`Noter ${r.designation}`}
                onChange={(v) => v && setEditing({ itemId: r.item_id, designation: r.designation, rating: v, initial: null })}
              />
            ) : null}
          </div>
        ))}
      </div>
      {editing && (
        <ProductReviewDialog
          itemId={editing.itemId}
          designation={editing.designation}
          initial={editing.initial}
          initialRating={editing.rating}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.push(editing.initial ? "Avis mis à jour." : "Merci ! Votre avis est publié.", "success");
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}
