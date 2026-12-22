"use client";

import { formatDate, formatFCFA } from "@/lib/format";
import { ORDER_STEPS, PICKUP_STEPS, orderStatusLabel } from "@/lib/shop";
import type { ShopOrder, ShopOrderStatus } from "@/lib/types";
import { ConditionBadge, warrantyText } from "@/components/shop/PartCondition";

export function OrderStatusBadge({ status, fulfillment }: { status: ShopOrderStatus; fulfillment?: string | null }) {
  return <span className={"ord-badge ord-" + status}>{orderStatusLabel(status, fulfillment)}</span>;
}

// Frise de suivi. Livraison : en attente → confirmée → expédiée → livrée ;
// retrait : en attente → confirmée → prête au retrait → retirée.
export function OrderTimeline({ status, fulfillment }: { status: ShopOrderStatus; fulfillment?: string | null }) {
  if (status === "cancelled") {
    return <div className="ord-cancelled-banner">Cette commande a été annulée.</div>;
  }
  const pickup = fulfillment === "pickup";
  const steps = pickup ? PICKUP_STEPS : ORDER_STEPS;
  // Anciennes commandes en retrait « expédiées » vers le point : entre confirmée et prête.
  const current = pickup && status === "shipped" ? 1 : steps.indexOf(status);
  return (
    <ol className="ord-steps">
      {steps.map((s, i) => (
        <li key={s} className={i < current ? "done" : i === current ? "current" : ""}>
          <span className="ord-step-dot">{i < current ? "✓" : i + 1}</span>
          <span className="ord-step-label">{orderStatusLabel(s, fulfillment)}</span>
        </li>
      ))}
    </ol>
  );
}

export function OrderLinesTable({ order }: { order: ShopOrder }) {
  const hasVat = Number(order.vat) > 0;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Référence</th>
            <th>Désignation</th>
            <th className="num">Qté</th>
            <th className="num">Prix unit. HT</th>
            <th className="num">Total HT</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((l, i) => (
            <tr key={(l.item_id ?? "") + i}>
              <td className="mono">{l.reference}</td>
              <td>
                {l.designation} <ConditionBadge condition={l.condition} grade={l.condition_grade} hideNew size="sm" />
                {warrantyText(l.warranty_days) && (
                  <span className="muted" style={{ fontSize: 11.5 }}> · {warrantyText(l.warranty_days)}</span>
                )}
                {l.delivery_days != null && l.delivery_days > 0 && (
                  <span className="muted" style={{ fontSize: 11.5 }}>
                    {" "}
                    · délai {l.delivery_days} j
                  </span>
                )}
              </td>
              <td className="num">
                {l.quantity}
                {(l.backorder_quantity ?? 0) > 0 && (
                  <div className="ord-preorder" title="Pièces à commander chez le fournisseur pour ce client (hors stock)">
                    dont {l.backorder_quantity} en pré-commande
                  </div>
                )}
              </td>
              <td className="num">
                {l.list_unit_price && (
                  <s className="ord-list-price" title="Prix catalogue avant remise">
                    {formatFCFA(l.list_unit_price)}
                  </s>
                )}
                {formatFCFA(l.unit_price)}
              </td>
              <td className="num">{formatFCFA(l.line_total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4} className="num">
              Total HT
            </td>
            <td className="num">{formatFCFA(order.total_ht)}</td>
          </tr>
          {hasVat && (
            <tr>
              <td colSpan={4} className="num">
                TVA
              </td>
              <td className="num">{formatFCFA(order.vat)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={4} className="num" style={{ fontWeight: 700 }}>
              {hasVat ? "Total TTC" : "Total"}
            </td>
            <td className="num" style={{ fontWeight: 700 }}>
              {formatFCFA(order.total_ttc)}
            </td>
          </tr>
          {Number(order.discount) > 0 && (
            <tr className="ord-discount-row">
              <td colSpan={4} className="num">
                Remise négociée (déjà déduite)
              </td>
              <td className="num">− {formatFCFA(order.discount)}</td>
            </tr>
          )}
        </tfoot>
      </table>
    </div>
  );
}

export function OrderSummaryFields({ order }: { order: ShopOrder }) {
  return (
    <div className="detail-grid">
      <SummaryField label="Date de commande" value={formatDate(order.order_date)} />
      <SummaryField
        label="Livraison estimée"
        value={order.estimated_delivery_date ? formatDate(order.estimated_delivery_date) : "—"}
      />
      <SummaryField label="Client" value={order.client.name} />
      <SummaryField label="Passée par" value={order.placed_by || "—"} />
    </div>
  );
}

function SummaryField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="cat-field-label">{label}</div>
      <div className="cat-field-value">{value}</div>
    </div>
  );
}
