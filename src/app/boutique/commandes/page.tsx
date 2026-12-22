"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { formatDate, formatFCFA } from "@/lib/format";
import { ORDER_STATUS_LABELS, ORDER_STATUSES } from "@/lib/shop";
import type { ShopOrderStatus } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pagination } from "@/components/ui";
import { OrderStatusBadge } from "@/components/shop/OrderParts";
import { PaymentBadge } from "@/components/shop/PaymentPanel";
import { useCart } from "@/components/shop/CartContext";

const LIMIT = 20;

export default function MyOrdersPage() {
  const router = useRouter();
  const { enabled } = useCart();
  const [status, setStatus] = useState<"" | ShopOrderStatus>("");
  const [page, setPage] = useState(1);

  const orders = useAsync(
    () =>
      enabled
        ? api.myOrders({ status: status || undefined, page, limit: LIMIT })
        : Promise.resolve(null),
    [enabled, status, page],
  );

  if (!enabled) {
    return (
      <div className="card">
        <EmptyState message="Le suivi des commandes est réservé aux comptes client." />
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Mes commandes</h1>
          <div className="sub">Suivez l&apos;avancement de vos commandes</div>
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
            {ORDER_STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      {orders.error && <ErrorBox message={orders.error} />}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Date</th>
              <th className="num">Articles</th>
              <th className="num">Total TTC</th>
              <th>Livraison estimée</th>
              <th>Statut</th>
              <th>Paiement</th>
            </tr>
          </thead>
          <tbody>
            {orders.loading && !orders.data ? (
              <tr>
                <td colSpan={7}>
                  <Loading />
                </td>
              </tr>
            ) : orders.data && orders.data.items.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState message="Aucune commande" hint="Vos commandes apparaîtront ici." />
                </td>
              </tr>
            ) : (
              orders.data?.items.map((o) => (
                <tr
                  key={o.id}
                  className="clickable"
                  onClick={() => router.push(`/boutique/commandes/${o.id}`)}
                >
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {o.order_number}
                  </td>
                  <td className="nowrap">{formatDate(o.order_date)}</td>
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
                    {o.status === "delivered" && !o.received_by_client && (
                      <span className="rv-hint">À confirmer</span>
                    )}
                    {o.status === "delivered" && o.received_by_client && !o.review && (
                      <span className="rv-hint">★ À noter</span>
                    )}
                    {o.review && (
                      <span className="rv-hint done" title={`Votre note : ${o.review.rating}/5`}>
                        {"★".repeat(o.review.rating)}
                      </span>
                    )}
                  </td>
                  <td>
                    {o.status !== "offered" && <PaymentBadge status={o.payment_status} />}
                    {o.fulfillment === "pickup" && (
                      <span className="muted" style={{ fontSize: 11, display: "block" }}>Retrait</span>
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
    </>
  );
}
