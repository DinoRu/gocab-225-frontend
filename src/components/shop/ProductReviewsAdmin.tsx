"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import type { ProductReview } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pagination, useToast } from "@/components/ui";
import { Appreciation, Stars } from "@/components/shop/Reviews";

const LIMIT = 20;

/** Modération des avis produits : réponse publique du vendeur, masquage des avis abusifs. */
export function ProductReviewsAdmin() {
  const [filter, setFilter] = useState<"" | "unanswered" | "low" | "hidden">("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const summary = useAsync(() => api.adminProductReviewsSummary(), []);
  const list = useAsync(
    () =>
      api.adminProductReviews({
        page,
        limit: LIMIT,
        search: debounced.trim() || undefined,
        replied: filter === "unanswered" ? false : undefined,
        hidden: filter === "hidden" ? true : filter === "" ? undefined : false,
        max_rating: filter === "low" ? 2 : undefined,
      }),
    [filter, debounced, page],
  );
  const s = summary.data;
  const items = list.data?.items ?? [];

  function refresh() {
    list.reload();
    summary.reload();
  }

  return (
    <>
      {s && (
        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          <div className="kpi">
            <div className="label">Note moyenne des pièces</div>
            <div className="value">
              {s.average != null ? s.average.toFixed(1).replace(".", ",") : "—"}
              {s.average != null && (
                <span style={{ marginLeft: 8 }}>
                  <Stars value={s.average} size={16} />
                </span>
              )}
            </div>
          </div>
          <div className="kpi">
            <div className="label">Avis publiés</div>
            <div className="value">{s.count}</div>
            <div className="muted" style={{ fontSize: 12 }}>
              sur {s.products_rated} pièce{s.products_rated > 1 ? "s" : ""}
            </div>
          </div>
          <div className="kpi">
            <div className="label">Notes ≤ 2 sans réponse</div>
            <div className="value" style={{ color: s.unanswered_low ? "var(--danger, #c0392b)" : undefined }}>
              {s.unanswered_low}
            </div>
          </div>
          <div className="kpi">
            <div className="label">Avis masqués</div>
            <div className="value">{s.hidden}</div>
          </div>
        </div>
      )}

      <div className="cr-filters" style={{ alignItems: "center" }}>
        {([
          ["", "Tous"],
          ["unanswered", "Sans réponse"],
          ["low", "Notes ≤ 2"],
          ["hidden", "Masqués"],
        ] as const).map(([v, label]) => (
          <button
            key={v}
            className={"cr-filter" + (filter === v ? " active" : "")}
            onClick={() => {
              setFilter(v);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
        <input
          className="input"
          style={{ marginLeft: "auto", maxWidth: 280 }}
          placeholder="Pièce, client, commentaire…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Rechercher un avis produit"
        />
      </div>

      {list.error && <ErrorBox message={list.error} />}
      <div className="card" style={{ padding: 0 }}>
        {list.loading && !list.data ? (
          <Loading />
        ) : items.length === 0 ? (
          <EmptyState
            message="Aucun avis produit"
            hint="Les clients peuvent noter une pièce dès qu'ils ont reçu une commande qui la contient."
          />
        ) : (
          items.map((r) => <AdminProductReview key={r.id} r={r} onChanged={refresh} />)
        )}
      </div>
      {list.data && list.data.total > LIMIT && (
        <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} limit={LIMIT} onPage={setPage} />
      )}
    </>
  );
}

function AdminProductReview({ r, onChanged }: { r: ProductReview; onChanged: () => void }) {
  const toast = useToast();
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(r.admin_reply ?? "");
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.push(ok, "success");
      setReplying(false);
      onChanged();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={"rv-list-item" + (r.is_hidden ? " pr-hidden" : "")}>
      <div className="rv-list-meta">
        {r.item && (
          <Link href={`/boutique/produits/${r.item.id}#avis`} className="cat-source-link" style={{ fontWeight: 600 }}>
            {r.item.designation}
          </Link>
        )}
        {r.item && <span className="mono muted">{r.item.reference}</span>}
        {r.is_hidden && <span className="pr-badge-hidden">Masqué</span>}
      </div>
      <div className="pr-item-head">
        <Stars value={r.rating} size={15} />
        <Appreciation value={r.rating} size="sm" />
        {r.title && <strong>{r.title}</strong>}
      </div>
      <div className="pr-item-meta">
        <span>
          {r.client?.name ?? r.author} (affiché « {r.author} »)
        </span>
        <span>· {formatDate(r.created_at)}</span>
        {r.order_number && r.order_id && (
          <Link href={`/catalogue/commandes/${r.order_id}`} className="mono">
            · {r.order_number}
          </Link>
        )}
        {r.vehicle && <span>· Monté sur {r.vehicle}</span>}
      </div>
      {r.comment && <p className="pr-comment">{r.comment}</p>}
      {r.admin_reply && !replying && (
        <div className="rv-reply">
          <div className="rv-reply-head">Réponse du vendeur{r.replied_at && ` · ${formatDate(r.replied_at)}`}</div>
          <div>{r.admin_reply}</div>
        </div>
      )}
      {replying ? (
        <div style={{ marginTop: 8 }}>
          <textarea
            className="input"
            rows={3}
            maxLength={2000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Réponse publique, visible sous l'avis…"
            autoFocus
            aria-label="Réponse du vendeur"
          />
          <div className="row-flex" style={{ gap: 6, marginTop: 6, justifyContent: "flex-end" }}>
            <button className="btn btn-sm" onClick={() => setReplying(false)} disabled={busy}>
              Annuler
            </button>
            <button
              className="btn btn-sm btn-primary"
              disabled={busy || !reply.trim()}
              onClick={() => run(() => api.replyProductReview(r.id, reply), "Réponse publiée.")}
            >
              Publier la réponse
            </button>
          </div>
        </div>
      ) : (
        <div className="row-flex" style={{ gap: 6, marginTop: 8 }}>
          <button className="btn btn-sm" onClick={() => setReplying(true)} disabled={busy}>
            {r.admin_reply ? "Modifier la réponse" : "Répondre"}
          </button>
          {r.admin_reply && (
            <button
              className="btn btn-sm"
              disabled={busy}
              onClick={() => run(() => api.replyProductReview(r.id, null), "Réponse retirée.")}
            >
              Retirer la réponse
            </button>
          )}
          <button
            className="btn btn-sm"
            disabled={busy}
            onClick={() =>
              run(
                () => api.setProductReviewHidden(r.id, !r.is_hidden),
                r.is_hidden ? "Avis réaffiché." : "Avis masqué : il ne compte plus dans la note.",
              )
            }
            title={r.is_hidden ? "Réafficher sur la fiche produit" : "Masquer un avis abusif ou hors sujet"}
          >
            {r.is_hidden ? "Réafficher" : "Masquer"}
          </button>
        </div>
      )}
    </div>
  );
}
