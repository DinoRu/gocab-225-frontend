"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { formatDate, formatFCFA } from "@/lib/format";
import { ORDER_STATUS_LABELS, ORDER_STATUSES } from "@/lib/shop";
import type { ShopOrderStatus } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pagination } from "@/components/ui";
import { OrderStatusBadge } from "@/components/shop/OrderParts";
import { PaymentBadge } from "@/components/shop/PaymentPanel";
import { parsePickupScan } from "@/components/shop/PickupQr";

const LIMIT = 30;

export default function ShopOrdersAdminPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"" | ShopOrderStatus>("");
  const [fulfillment, setFulfillment] = useState<"" | "delivery" | "pickup">("");
  const [pointId, setPointId] = useState("");
  // Filtres initiaux depuis l'URL (?status=…&fulfillment=…), ex. liens du tableau de bord.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("status");
    if (s && (ORDER_STATUSES as string[]).includes(s)) setStatus(s as ShopOrderStatus);
    const f = q.get("fulfillment");
    if (f === "delivery" || f === "pickup") setFulfillment(f);
    const p = q.get("point");
    if (p) setPointId(p);
  }, []);
  const points = useAsync(() => api.pickupPoints(), []);
  const showPoint = fulfillment === "pickup" || status === "ready";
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

  const orders = useAsync(
    () =>
      api.listShopOrders({
        status: status || undefined,
        search: debounced.trim() || undefined,
        fulfillment: fulfillment || undefined,
        pickup_point_id: showPoint && pointId ? pointId : undefined,
        page,
        limit: LIMIT,
      }),
    [status, debounced, page, fulfillment, pointId, showPoint],
  );

  // Compteurs « à traiter » indépendants des filtres.
  const pending = useAsync(() => api.listShopOrders({ status: "pending", limit: 1 }), []);
  const ready = useAsync(() => api.listShopOrders({ status: "ready", limit: 1 }), []);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Commandes boutique</h1>
          <div className="sub">Commandes passées par les clients depuis le catalogue en ligne</div>
        </div>
      </div>

      <div className="cr-filters">
        <button
          className={"cr-filter" + (status === "" ? " active" : "")}
          onClick={() => {
            setStatus("");
            setPage(1);
          }}
        >
          Toutes
        </button>
        {ORDER_STATUSES.map((s) => (
          <button
            key={s}
            className={"cr-filter" + (status === s ? " active" : "")}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
          >
            {s === "ready" ? "À retirer" : ORDER_STATUS_LABELS[s]}
            {s === "pending" && pending.data && pending.data.total > 0 && (
              <span className="ord-count">{pending.data.total}</span>
            )}
            {s === "ready" && ready.data && ready.data.total > 0 && (
              <span className="ord-count">{ready.data.total}</span>
            )}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="field" style={{ flex: "1 1 280px" }}>
          <label>Recherche</label>
          <input
            className="input"
            placeholder="N° de commande, client, n° de suivi, code ou QR de retrait…"
            value={search}
            // QR de retrait lu par une douchette : on ne garde que son code.
            onChange={(e) => {
              const v = e.target.value;
              const scan = parsePickupScan(v);
              setSearch(scan.orderNumber ? scan.code : v);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="ord-mode">Mode</label>
          <select
            id="ord-mode"
            className="input"
            value={fulfillment}
            onChange={(e) => {
              setFulfillment(e.target.value as typeof fulfillment);
              setPage(1);
            }}
          >
            <option value="">Livraison et retrait</option>
            <option value="delivery">Livraison à domicile</option>
            <option value="pickup">Retrait en point</option>
          </select>
        </div>
        {showPoint && (
          <div className="field">
            <label htmlFor="ord-point">Point de retrait</label>
            <select
              id="ord-point"
              className="input"
              value={pointId}
              onChange={(e) => {
                setPointId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tous les points</option>
              {points.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {orders.error && <ErrorBox message={orders.error} />}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Date</th>
              <th>Client</th>
              <th className="num">Articles</th>
              <th className="num">Total TTC</th>
              <th>Livraison estimée</th>
              <th>Statut</th>
              <th>Paiement</th>
              <th>Vente</th>
            </tr>
          </thead>
          <tbody>
            {orders.loading && !orders.data ? (
              <tr>
                <td colSpan={9}>
                  <Loading />
                </td>
              </tr>
            ) : orders.data && orders.data.items.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    message="Aucune commande"
                    hint="Les commandes des comptes clients apparaîtront ici."
                  />
                </td>
              </tr>
            ) : (
              orders.data?.items.map((o) => (
                <tr
                  key={o.id}
                  className="clickable"
                  onClick={() => router.push(`/catalogue/commandes/${o.id}`)}
                >
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {o.order_number}
                    {o.is_preorder && (
                      <span
                        className="badge ord-preorder-badge"
                        title="Contient des pièces à commander chez le fournisseur pour ce client"
                      >
                        Pré-commande
                      </span>
                    )}
                  </td>
                  <td className="nowrap">{formatDate(o.order_date)}</td>
                  <td>{o.client.name}</td>
                  <td className="num">{o.lines.reduce((n, l) => n + l.quantity, 0)}</td>
                  <td className="num nowrap">{formatFCFA(o.total_ttc)}</td>
                  <td className="nowrap">
                    {o.estimated_delivery_date ? (
                      formatDate(o.estimated_delivery_date)
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <OrderStatusBadge status={o.status} fulfillment={o.fulfillment} />
                  </td>
                  <td>
                    {o.status !== "offered" && <PaymentBadge status={o.payment_status} />}
                    {o.fulfillment === "pickup" && (
                      <span className="muted" style={{ fontSize: 11, display: "block" }}>Retrait</span>
                    )}
                  </td>
                  <td>
                    {o.converted_sale_id ? (
                      <span className="badge accent">Convertie</span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {orders.data && orders.data.total > 0 && (
        <Pagination
          page={orders.data.page}
          pages={orders.data.pages}
          total={orders.data.total}
          limit={LIMIT}
          onPage={setPage}
        />
      )}

      <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
        Les clients commandent les fiches <Link href="/catalogue" className="cat-source-link">publiées</Link>{" "}
        du catalogue ; le stock est réservé à la commande et rendu en cas d&apos;annulation.
      </p>
    </>
  );
}
