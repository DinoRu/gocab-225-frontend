"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { viewOrderInvoice } from "@/components/PdfViewer";
import { useAsync } from "@/lib/useAsync";
import { formatDate } from "@/lib/format";
import { ORDER_STATUS_LABELS, TRANSITION_LABELS, orderTransitions } from "@/lib/shop";
import type { ShopOrderAdmin, ShopOrderStatus } from "@/lib/types";
import { ErrorBox, Loading, Modal, useToast } from "@/components/ui";
import {
  OrderLinesTable,
  OrderStatusBadge,
  OrderSummaryFields,
  OrderTimeline,
} from "@/components/shop/OrderParts";
import { ShippingInfo } from "@/components/shop/ShippingInfo";
import { ConversationThread } from "@/components/shop/ConversationThread";
import { DiscountDialog } from "@/components/shop/DiscountDialog";
import { PaymentPanel } from "@/components/shop/PaymentPanel";
import { ReviewCard } from "@/components/shop/Reviews";
import { AdminFlowPanel, HandoverDialog } from "@/components/shop/PickupFlow";
import { AdminOrderReturns } from "@/components/shop/Returns";

type Target = Exclude<ShopOrderStatus, "pending" | "offered">;

export default function ShopOrderAdminDetailPage() {
  const { id } = useParams<{ id: string }>();
  const order = useAsync(() => api.getShopOrder(id), [id]);
  const [target, setTarget] = useState<Target | null>(null);
  const [converting, setConverting] = useState(false);
  const [editShipping, setEditShipping] = useState(false);
  const [discounting, setDiscounting] = useState(false);
  const [handingOver, setHandingOver] = useState(false);
  const toast = useToast();

  const o = order.data;
  const canConvert = !!o && !o.converted_sale_id && !["offered", "pending", "cancelled"].includes(o.status);
  // Remise négociée : avant expédition et tant que la commande n'est pas passée en vente.
  const canDiscount = !!o && !o.converted_sale_id && ["pending", "confirmed"].includes(o.status);

  async function showInvoice() {
    if (!o) return;
    try {
      await viewOrderInvoice(o.id, o.invoice_number, "admin");
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Facture indisponible.", "error");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ marginBottom: 4 }}>
            <Link href="/catalogue/commandes" className="btn-link" style={{ paddingLeft: 0 }}>
              ← Commandes boutique
            </Link>
          </div>
          <h1 className="row-flex" style={{ gap: 10 }}>
            <span className="mono">{o ? o.order_number : "Commande"}</span>
            {o && <OrderStatusBadge status={o.status} fulfillment={o.fulfillment} />}
          </h1>
          {o && <div className="sub">{o.client.name}</div>}
        </div>
        {o && (
          <div className="row-flex" style={{ gap: 8 }}>
            {orderTransitions(o).map((t) => {
              // Livraison : expédition seulement une fois la commande payée.
              const blocked = t === "shipped" && o.payment_status !== "paid";
              return (
                <button
                  key={t}
                  className={"btn" + (t === "cancelled" ? " btn-danger" : " btn-primary")}
                  onClick={() => setTarget(t)}
                  disabled={blocked}
                  title={blocked ? "Expédition possible une fois la commande payée" : undefined}
                >
                  {o.status === "offered" && t === "cancelled" ? "Retirer l'offre" : TRANSITION_LABELS[t]}
                </button>
              );
            })}
            {canDiscount && (
              <button className="btn" onClick={() => setDiscounting(true)}>
                Accorder une remise
              </button>
            )}
            {o.status !== "cancelled" && (
              <button className="btn" onClick={showInvoice} title={`Facture ${o.invoice_number}`}>
                Voir la facture
              </button>
            )}
            {canConvert && (
              <button className="btn" onClick={() => setConverting(true)}>
                Convertir en vente
              </button>
            )}
          </div>
        )}
      </div>

      {order.error && <ErrorBox message={order.error} />}
      {order.loading && !o && <Loading />}

      {o && (
        <>
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <OrderTimeline status={o.status} fulfillment={o.fulfillment} />
          </div>
          <AdminFlowPanel o={o} onHandover={() => setHandingOver(true)} />

          <div className="ord-detail-grid">
            <div>
              <h2 className="cat-h2">Articles</h2>
              <OrderLinesTable order={o} />
              {o.status === "delivered" && <AdminOrderReturns orderId={o.id} />}

              {o.status !== "offered" && (
                <div className="card card-pad" style={{ marginTop: 16 }}>
                  <PaymentPanel order={o} viewer="admin" onChanged={() => order.reload()} />
                </div>
              )}

              <div className="card card-pad" style={{ marginTop: 16 }}>
                <ShippingInfo
                  order={o}
                  action={
                    o.fulfillment !== "pickup" && (o.status === "shipped" || o.status === "delivered") && (
                      <button className="btn btn-sm" onClick={() => setEditShipping(true)}>
                        Modifier le livreur
                      </button>
                    )
                  }
                />
              </div>

              {o.status === "delivered" && (
                <div className="card card-pad" style={{ marginTop: 16 }}>
                  <div className="cat-field-label" style={{ marginBottom: 6 }}>Réception et avis du client</div>
                  {o.received_by_client ? (
                    <div className="muted" style={{ fontSize: 12.5, marginBottom: o.review ? 8 : 0 }}>
                      {o.fulfillment === "pickup" ? "Retirée au comptoir" : "Réception confirmée par le client"}
                      {o.client_received_at && ` le ${formatDate(o.client_received_at)}`}.
                    </div>
                  ) : (
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      Le client n&apos;a pas encore confirmé la réception : il est invité à le faire et à noter le service.
                    </div>
                  )}
                  {o.review ? (
                    <ReviewCard review={o.review} viewer="admin" onReplied={() => order.reload()} />
                  ) : (
                    o.received_by_client && <div className="muted" style={{ fontSize: 12.5 }}>Pas encore d&apos;avis.</div>
                  )}
                </div>
              )}

              <h2 className="cat-h2" style={{ marginTop: 20 }}>
                Discussion avec le client
              </h2>
              <div className="card card-pad">
                <ConversationThread
                  viewer="admin"
                  deps={[id, o.invoice_revision]}
                  load={() => api.orderConversation(id)}
                  onInvoice={() => viewOrderInvoice(o.id, o.invoice_number, "admin")}
                  reply={(cid, body, _item, replyTo) => api.replyConversation(cid, body, null, id, replyTo)}
                  sendPhoto={(cid, file, caption, replyTo) => api.sendAdminPhoto(cid, file, caption, id, replyTo)}
                  itemHref={(iid) => `/catalogue/${iid}`}
                  emptyHint="Aucun échange sur cette commande. Écrivez au client : il verra le message dans son espace."
                />
              </div>
            </div>
            <div className="card card-pad ord-side">
              <OrderSummaryFields order={o} />
              <div className="cat-field-block">
                <div className="cat-field-label">Facture</div>
                <div className="mono">{o.invoice_number}</div>
                {o.invoice_revision > 0 && (
                  <div className="muted" style={{ fontSize: 12 }}>
                    Remise négociée · émise le {formatDate(o.invoice_revised_at ?? o.updated_at)}
                  </div>
                )}
              </div>
              <div className="cat-field-block">
                <div className="cat-field-label">TVA</div>
                <div>{o.vat_applicable ? "Applicable" : "Non applicable"}</div>
              </div>
              <div className="cat-field-block">
                <div className="cat-field-label">Vente liée</div>
                {o.converted_sale_id ? (
                  <Link href="/ventes/ventes" className="cat-linked-part">
                    Vente créée — voir les ventes <span aria-hidden="true">→</span>
                  </Link>
                ) : (
                  <div className="muted">
                    Pas encore convertie
                    {o.status === "pending" && " (confirmez d'abord la commande)"}
                  </div>
                )}
              </div>
              <div className="cat-field-block">
                <div className="cat-field-label">Message du client</div>
                <div className="cat-prose">{o.notes || <span className="muted">—</span>}</div>
              </div>
              <div className="cat-field-block">
                <div className="cat-field-label">Notes internes</div>
                <div className="cat-prose">{o.admin_notes || <span className="muted">—</span>}</div>
              </div>
              <div className="cat-timestamps muted">
                Mise à jour le {formatDate(o.updated_at)}
              </div>
            </div>
          </div>

          {target && (
            <StatusDialog
              order={o}
              target={target}
              onClose={() => setTarget(null)}
              onDone={() => {
                setTarget(null);
                order.reload();
              }}
            />
          )}
          {handingOver && (
            <HandoverDialog
              order={o}
              onClose={() => setHandingOver(false)}
              onDone={() => {
                setHandingOver(false);
                order.reload();
              }}
            />
          )}
          {editShipping && (
            <ShippingDialog
              order={o}
              onClose={() => setEditShipping(false)}
              onDone={() => {
                setEditShipping(false);
                order.reload();
              }}
            />
          )}
          {discounting && (
            <DiscountDialog
              order={o}
              onClose={() => setDiscounting(false)}
              onDone={() => {
                setDiscounting(false);
                order.reload();
              }}
            />
          )}
          {converting && (
            <ConvertDialog
              order={o}
              onClose={() => setConverting(false)}
              onDone={() => {
                setConverting(false);
                order.reload();
              }}
            />
          )}
        </>
      )}
    </>
  );
}

function StatusDialog({
  order,
  target,
  onClose,
  onDone,
}: {
  order: ShopOrderAdmin;
  target: Target;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [notes, setNotes] = useState(order.admin_notes ?? "");
  const [eta, setEta] = useState(order.estimated_delivery_date ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [courier, setCourier] = useState<Courier>(courierOf(order));
  const askEta = target === "confirmed" || target === "shipped";
  const askShipping = target === "shipped";
  const withdraw = order.status === "offered" && target === "cancelled";
  const label = withdraw ? "Retirer l'offre" : TRANSITION_LABELS[target];

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await api.changeShopOrderStatus(order.id, {
        status: target,
        admin_notes: notes,
        estimated_delivery_date: askEta && eta ? eta : undefined,
        ...(askShipping ? courierBody(courier) : {}),
      });
      toast.push(withdraw ? "Offre retirée." : `Commande ${ORDER_STATUS_LABELS[target].toLowerCase()}.`, "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Action impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`${label} — ${order.order_number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Retour
          </button>
          <button
            className={"btn " + (target === "cancelled" ? "btn-danger" : "btn-primary")}
            onClick={submit}
            disabled={busy || (askShipping && !courierValid(courier))}
          >
            {busy ? "…" : label}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      {target === "ready" && (
        <p style={{ marginTop: 0 }}>
          Le client reçoit dans la discussion de sa commande un <strong>code de retrait</strong>, l&apos;adresse et les
          horaires du point « {order.pickup_point?.name ?? "de retrait"} »
          {order.payment_status === "paid" ? "." : ", et le montant à régler en espèces."} Il présentera ce code au
          comptoir.
        </p>
      )}
      {target === "cancelled" && (
        <p style={{ marginTop: 0 }}>
          {withdraw
            ? "L'offre ne pourra plus être acceptée ; le client en est prévenu dans la discussion."
            : "La commande sera annulée et le stock réservé sera rendu au catalogue."}
        </p>
      )}
      {askShipping && (
        <>
          <CourierFields value={courier} onChange={setCourier} autoFocus />
          <p className="ship-auto-note">
            {order.tracking_number ? (
              <>N° de suivi : <span className="mono">{order.tracking_number}</span></>
            ) : (
              <>Le n° de suivi est généré automatiquement (format <span className="mono">GC-AAMMJJ-XXXXX</span>).</>
            )}{" "}
            Le client reçoit le n° de suivi et le contact du livreur dans la discussion de sa commande.
          </p>
        </>
      )}
      {askEta && (
        <div className="field" style={{ marginBottom: 12 }}>
          <label>Date de livraison estimée</label>
          <input
            className="input"
            type="date"
            value={eta}
            onChange={(e) => setEta(e.target.value)}
          />
        </div>
      )}
      <div className="field">
        <label>Notes internes</label>
        <textarea
          className="input"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Non visibles par le client"
        />
      </div>
    </Modal>
  );
}

function ConvertDialog({
  order,
  onClose,
  onDone,
}: {
  order: ShopOrderAdmin;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [vat, setVat] = useState(order.vat_applicable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await api.convertShopOrder(order.id, vat);
      toast.push("Vente créée dans le module ventes.", "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Conversion impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Convertir en vente"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "…" : "Créer la vente"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        Une vente sera créée pour <strong>{order.client.name}</strong> avec les{" "}
        {order.lines.length} ligne(s) de la commande. Elle permettra d&apos;émettre le bon de
        livraison, la facture et d&apos;enregistrer les encaissements.
      </p>
      <label className="checkbox-item" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" checked={vat} onChange={(e) => setVat(e.target.checked)} />
        TVA applicable sur la vente
      </label>
    </Modal>
  );
}

const CARRIERS = ["Livreur interne", "Retrait en magasin", "DHL", "Chronopost", "UPS", "FedEx", "La Poste", "Yango Delivery"];

function CarrierList() {
  return (
    <datalist id="carriers">
      {CARRIERS.map((c) => (
        <option key={c} value={c} />
      ))}
    </datalist>
  );
}

type Courier = { name: string; phone: string; vehicle: string; carrier: string };

function courierOf(o: ShopOrderAdmin): Courier {
  return {
    name: o.courier_name ?? "",
    phone: o.courier_phone ?? "",
    vehicle: o.courier_vehicle ?? "",
    carrier: o.carrier ?? "",
  };
}

function courierValid(c: Courier): boolean {
  return c.name.trim().length >= 2 && c.phone.replace(/\D/g, "").length >= 6;
}

function courierBody(c: Courier) {
  return {
    courier_name: c.name.trim(),
    courier_phone: c.phone.trim(),
    courier_vehicle: c.vehicle.trim() || null,
    carrier: c.carrier.trim() || null,
  };
}

/** Infos du livreur, demandées au passage « expédiée ». */
function CourierFields({
  value: c,
  onChange,
  autoFocus,
}: {
  value: Courier;
  onChange: (c: Courier) => void;
  autoFocus?: boolean;
}) {
  const set = (patch: Partial<Courier>) => onChange({ ...c, ...patch });
  return (
    <div className="form-grid cat-grid-2" style={{ marginBottom: 8 }}>
      <div className="field">
        <label htmlFor="cr-name">Nom du livreur *</label>
        <input id="cr-name" className="input" maxLength={120} value={c.name} onChange={(e) => set({ name: e.target.value })} placeholder="ex. Koné Ibrahim" autoFocus={autoFocus} />
      </div>
      <div className="field">
        <label htmlFor="cr-phone">Téléphone du livreur *</label>
        <input id="cr-phone" className="input" type="tel" maxLength={30} value={c.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="07 00 00 00 00" />
      </div>
      <div className="field">
        <label htmlFor="cr-vehicle">Véhicule / immatriculation</label>
        <input id="cr-vehicle" className="input" maxLength={60} value={c.vehicle} onChange={(e) => set({ vehicle: e.target.value })} placeholder="ex. Moto · 1234 AB 01" />
      </div>
      <div className="field">
        <label htmlFor="cr-carrier">Service de livraison</label>
        <input id="cr-carrier" className="input" list="carriers" maxLength={100} value={c.carrier} onChange={(e) => set({ carrier: e.target.value })} placeholder="ex. Livreur interne, Yango…" />
        <CarrierList />
      </div>
    </div>
  );
}

function ShippingDialog({
  order,
  onClose,
  onDone,
}: {
  order: ShopOrderAdmin;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [courier, setCourier] = useState<Courier>(courierOf(order));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await api.updateShopOrderShipping(order.id, courierBody(courier));
      toast.push("Livreur mis à jour.", "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Livreur — ${order.order_number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !courierValid(courier)}>
            {busy ? "…" : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <CourierFields value={courier} onChange={setCourier} autoFocus />
      <p className="ship-auto-note">
        N° de suivi : <span className="mono">{order.tracking_number ?? "—"}</span> (généré à l&apos;expédition, non
        modifiable). Visible par le client dans le détail de sa commande.
      </p>
    </Modal>
  );
}
