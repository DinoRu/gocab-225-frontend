"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { EmptyState, ErrorBox, Loading, Pagination } from "@/components/ui";
import { Appreciation, ReviewCard, Stars } from "@/components/shop/Reviews";
import { ProductReviewsAdmin } from "@/components/shop/ProductReviewsAdmin";

const LIMIT = 20;

type Tab = "service" | "products";

/** Avis clients : sur le service (commandes livrées) et sur les pièces (fiches produit). */
export default function ReviewsAdminPage() {
  const [tab, setTab] = useState<Tab>("service");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("onglet") === "pieces") setTab("products");
  }, []);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Avis clients</h1>
          <div className="sub">
            {tab === "service"
              ? "Notes du service laissées par les clients après réception de leur commande"
              : "Avis publiés sur les fiches produit par les acheteurs vérifiés"}
          </div>
        </div>
        <div className="seg" role="tablist" aria-label="Type d'avis">
          <button type="button" role="tab" aria-selected={tab === "service"} className={"seg-btn" + (tab === "service" ? " active" : "")} onClick={() => setTab("service")}>
            Service
          </button>
          <button type="button" role="tab" aria-selected={tab === "products"} className={"seg-btn" + (tab === "products" ? " active" : "")} onClick={() => setTab("products")}>
            Pièces
          </button>
        </div>
      </div>
      {tab === "service" ? <ServiceReviews /> : <ProductReviewsAdmin />}
    </>
  );
}

function ServiceReviews() {
  const [rating, setRating] = useState<number | null>(null);
  const [replied, setReplied] = useState<"" | "yes" | "no">("");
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

  const summary = useAsync(() => api.adminReviewsSummary(), []);
  const reviews = useAsync(
    () =>
      api.adminReviews({
        rating: rating ?? undefined,
        replied: replied === "" ? undefined : replied === "yes",
        search: debounced.trim() || undefined,
        page,
        limit: LIMIT,
      }),
    [rating, replied, debounced, page],
  );

  const s = summary.data;
  const maxDist = s ? Math.max(1, ...Object.values(s.distribution)) : 1;

  return (
    <>
      {summary.error && <ErrorBox message={summary.error} />}
      {s && (
        <div className="card card-pad" style={{ marginBottom: 16 }}>
          <div className="rv-summary">
            <div className="rv-big">
              <div className="rv-avg">{s.average != null ? s.average.toFixed(1).replace(".", ",") : "—"}</div>
              {s.average != null && <Stars value={s.average} size={20} />}
              {s.average != null && (
                <div style={{ marginTop: 4 }}>
                  <Appreciation value={s.average} />
                </div>
              )}
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                {s.count} avis
                {s.response_rate != null && ` · ${String(s.response_rate).replace(".", ",")} % des commandes livrées`}
              </div>
            </div>
            <div>
              <div className="rv-dist">
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = s.distribution[String(n)] ?? 0;
                  return (
                    <button
                      key={n}
                      type="button"
                      className={"rv-dist-row" + (rating === n ? " active" : "")}
                      onClick={() => {
                        setRating(rating === n ? null : n);
                        setPage(1);
                      }}
                      title={`Afficher les avis ${n} étoile${n > 1 ? "s" : ""}`}
                    >
                      <span>{n} ★</span>
                      <span className="rv-bar">
                        <span style={{ width: `${(c / maxDist) * 100}%` }} />
                      </span>
                      <span className="num">{c}</span>
                    </button>
                  );
                })}
              </div>
              <div className="rv-subs" style={{ marginTop: 10 }}>
                <span>
                  Livraison / retrait{" "}
                  {s.delivery_average != null ? (
                    <>
                      <Stars value={s.delivery_average} size={13} /> {s.delivery_average.toFixed(1).replace(".", ",")}
                    </>
                  ) : (
                    "—"
                  )}
                </span>
                <span>
                  Pièces conformes{" "}
                  {s.product_average != null ? (
                    <>
                      <Stars value={s.product_average} size={13} /> {s.product_average.toFixed(1).replace(".", ",")}
                    </>
                  ) : (
                    "—"
                  )}
                </span>
                {s.unanswered > 0 && (
                  <span style={{ color: s.unanswered_low ? "var(--danger, #c0392b)" : undefined }}>
                    {s.unanswered} sans réponse{s.unanswered_low > 0 && ` (dont ${s.unanswered_low} note ≤ 2)`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="cr-filters" style={{ alignItems: "center" }}>
        {([
          ["", "Tous"],
          ["no", "Sans réponse"],
          ["yes", "Répondus"],
        ] as const).map(([v, label]) => (
          <button
            key={v}
            className={"cr-filter" + (replied === v ? " active" : "")}
            onClick={() => {
              setReplied(v);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
        {rating != null && (
          <button className="cr-filter active" onClick={() => setRating(null)} title="Retirer le filtre">
            {rating} ★ ✕
          </button>
        )}
        <input
          className="input"
          style={{ marginLeft: "auto", maxWidth: 280 }}
          placeholder="Client, n° de commande, commentaire…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Rechercher un avis"
        />
      </div>

      {reviews.error && <ErrorBox message={reviews.error} />}
      <div className="card" style={{ padding: 0 }}>
        {reviews.loading && !reviews.data ? (
          <Loading />
        ) : !reviews.data?.items.length ? (
          <EmptyState
            message="Aucun avis"
            hint="Les clients sont invités à noter le service dès qu'ils confirment la réception de leur commande."
          />
        ) : (
          reviews.data.items.map((r) => (
            <div key={r.id} className="rv-list-item">
              <div className="rv-list-meta">
                <Link href={`/catalogue/commandes/${r.order_id}`} className="mono cat-source-link">
                  {r.order_number}
                </Link>
                <span className="muted">{r.fulfillment === "pickup" ? "Retrait" : "Livraison"}</span>
              </div>
              <ReviewCard
                review={r}
                viewer="admin"
                onReplied={() => {
                  reviews.reload();
                  summary.reload();
                }}
              />
            </div>
          ))
        )}
      </div>

      {reviews.data && reviews.data.total > LIMIT && (
        <Pagination
          page={reviews.data.page}
          pages={reviews.data.pages}
          total={reviews.data.total}
          limit={LIMIT}
          onPage={setPage}
        />
      )}
    </>
  );
}
