"use client";

import { useState } from "react";
import { formatDateTime } from "@/lib/shop";
import type { ShopOrder } from "@/lib/types";

import { PickupPointCard } from "./FulfillmentPicker";

/** Bloc « Suivi du colis » : transporteur, n° de suivi (copiable), dates d'expédition / réception. */
export function ShippingInfo({ order: o, action }: { order: ShopOrder; action?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const hasAny = o.carrier || o.tracking_number || o.courier_name || o.shipped_at || o.delivered_at;

  async function copy() {
    if (!o.tracking_number) return;
    try {
      await navigator.clipboard.writeText(o.tracking_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* presse-papiers indisponible */
    }
  }

  return (
    <div className="ship-box">
      <div className="ship-head">
        <div className="cat-section-title" style={{ margin: 0 }}>
          {o.fulfillment === "pickup" ? "Retrait de la commande" : "Suivi du colis"}
        </div>
        {action}
      </div>
      {o.fulfillment === "pickup" && o.pickup_point && (
        <div style={{ marginBottom: 12 }}>
          <div className="ship-addr-label">Point de retrait</div>
          <PickupPointCard point={o.pickup_point} />
        </div>
      )}
      {o.fulfillment !== "pickup" && o.delivery_address && (
        <div className="ship-addr">
          <div className="ship-addr-label">Adresse de livraison</div>
          <div className="ship-addr-text">{o.delivery_address}</div>
          {o.delivery_phone && <div className="muted">Tél. {o.delivery_phone}</div>}
        </div>
      )}
      {!hasAny ? (
        <div className="muted" style={{ fontSize: 13 }}>
          {o.status === "cancelled"
            ? "Commande annulée."
            : o.fulfillment === "pickup" && (o.status === "pending" || o.status === "confirmed")
              ? "Vous serez prévenu dès que la commande sera disponible au point de retrait."
              : o.status === "pending" || o.status === "confirmed"
              ? "Le numéro de suivi sera communiqué à l'expédition."
              : "Aucun numéro de suivi renseigné."}
        </div>
      ) : (
        <dl className="ship-grid">
          <div>
            <dt>N° de suivi</dt>
            <dd>
              {o.tracking_number ? (
                <span className="ship-tracking">
                  <span className="mono">{o.tracking_number}</span>
                  <button type="button" className="btn-link ship-copy" onClick={copy}>
                    {copied ? "Copié ✓" : "Copier"}
                  </button>
                </span>
              ) : (
                <span className="muted">—</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Livreur</dt>
            <dd>
              {o.courier_name ? (
                <>
                  {o.courier_name}
                  {o.courier_phone && (
                    <>
                      {" · "}
                      <a href={`tel:${o.courier_phone.replace(/\s/g, "")}`}>{o.courier_phone}</a>
                    </>
                  )}
                  {(o.courier_vehicle || o.carrier) && (
                    <div className="muted" style={{ fontSize: 12 }}>
                      {[o.courier_vehicle, o.carrier].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </>
              ) : (
                o.carrier || <span className="muted">—</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Expédiée le</dt>
            <dd>{o.shipped_at ? formatDateTime(o.shipped_at) : <span className="muted">—</span>}</dd>
          </div>
          <div>
            <dt>Livrée le</dt>
            <dd>
              {o.delivered_at ? (
                <>
                  {formatDateTime(o.delivered_at)}
                  {o.received_by_client && <span className="ship-ok"> · réception confirmée par le client</span>}
                </>
              ) : (
                <span className="muted">—</span>
              )}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
