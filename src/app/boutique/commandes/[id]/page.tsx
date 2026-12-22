"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { viewOrderInvoice } from "@/components/PdfViewer";
import { useAsync } from "@/lib/useAsync";
import { formatFCFA } from "@/lib/format";
import { ConfirmDialog, ErrorBox, Loading, useToast } from "@/components/ui";
import {
  OrderLinesTable,
  OrderStatusBadge,
  OrderSummaryFields,
  OrderTimeline,
} from "@/components/shop/OrderParts";
import { useCart } from "@/components/shop/CartContext";
import { ShippingInfo } from "@/components/shop/ShippingInfo";
import { ConversationThread } from "@/components/shop/ConversationThread";
import { PaymentPanel } from "@/components/shop/PaymentPanel";
import { ReviewCard, ReviewDialog } from "@/components/shop/Reviews";
import { OrderProductRatings } from "@/components/shop/ProductReviews";
import { ClientFlowBanner } from "@/components/shop/PickupFlow";
import { ClientReturnsSection } from "@/components/shop/Returns";

export default function MyOrderPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MyOrder />
    </Suspense>
  );
}

function MyOrder() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { enabled } = useCart();
  const order = useAsync(() => (enabled ? api.myOrder(id) : Promise.resolve(null)), [id, enabled]);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [declining, setDeclining] = useState(false);
  const router = useRouter();
  const params = useSearchParams();
  const returned = useRef(false);

  // Retour de la page de paiement Mobile Money : le statut est relu auprès de l'agrégateur.
  useEffect(() => {
    if (!enabled || returned.current || params.get("paiement") !== "retour") return;
    returned.current = true;
    api
      .refreshMyPayment(id)
      .then((u) => {
        toast.push(
          u.payment_status === "paid"
            ? `Paiement reçu : merci ! Commande ${u.order_number} payée.`
            : u.payment_status === "pending"
              ? "Paiement en cours de confirmation par l'opérateur…"
              : "Le paiement n'a pas abouti. Vous pouvez réessayer.",
          u.payment_status === "paid" ? "success" : u.payment_status === "pending" ? "info" : "error",
        );
        order.reload();
      })
      .catch(() => undefined)
      .finally(() => router.replace(`/boutique/commandes/${id}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, params, id]);

  async function confirmCancel() {
    setBusy(true);
    try {
      await api.cancelMyOrder(id);
      toast.push("Commande annulée.", "success");
      setCancelling(false);
      order.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Annulation impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function answerOffer(accept: boolean) {
    setBusy(true);
    try {
      const updated = accept ? await api.acceptOffer(id) : await api.declineOffer(id);
      toast.push(
        accept ? `Offre acceptée : commande ${updated.order_number} passée.` : "Offre refusée.",
        "success",
      );
      setDeclining(false);
      order.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  const o = order.data;
  const offered = o?.status === "offered";
  // Le client confirme lui-même la réception, même après le passage « livrée » par le vendeur.
  // Retrait : la remise au comptoir (avec le code) vaut confirmation, pas de bouton côté client.
  const canReceive =
    !!o &&
    !o.received_by_client &&
    o.fulfillment !== "pickup" &&
    (o.status === "shipped" || o.status === "delivered");
  const canRate = !!o && o.status === "delivered" && o.received_by_client && !o.review;

  async function showInvoice() {
    if (!o) return;
    try {
      await viewOrderInvoice(o.id, o.invoice_number, "client", offered ? `Offre ${o.invoice_number}` : undefined);
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Facture indisponible.", "error");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ marginBottom: 4 }}>
            <Link href="/boutique/commandes" className="btn-link" style={{ paddingLeft: 0 }}>
              ← Mes commandes
            </Link>
          </div>
          <h1 className="row-flex" style={{ gap: 10 }}>
            <span className="mono">{o ? o.order_number : "Commande"}</span>
            {o && <OrderStatusBadge status={o.status} fulfillment={o.fulfillment} />}
          </h1>
        </div>
        <div className="row-flex" style={{ gap: 8 }}>
          {o && !offered && (
            <button
              className="btn"
              onClick={() => {
                setShowChat(true);
                setTimeout(
                  () => document.getElementById("order-chat")?.scrollIntoView({ behavior: "smooth" }),
                  50,
                );
              }}
            >
              💬 Contacter le vendeur
            </button>
          )}
          {o && o.status !== "cancelled" && (
            <button className="btn" onClick={showInvoice} title={`Facture ${o.invoice_number}`}>
              {offered ? "Voir l'offre" : "Voir la facture"}
            </button>
          )}
          {offered && (
            <>
              <button className="btn" onClick={() => setDeclining(true)} disabled={busy}>
                Refuser l&apos;offre
              </button>
              <button className="btn btn-primary" onClick={() => answerOffer(true)} disabled={busy}>
                Accepter et commander
              </button>
            </>
          )}
          {canReceive && (
            <button className="btn btn-primary" onClick={() => setReceiving(true)}>
              ✓ J&apos;ai reçu mon colis
            </button>
          )}
          {canRate && (
            <button className="btn btn-primary" onClick={() => setReceiving(true)}>
              ★ Donner mon avis
            </button>
          )}
          {o?.status === "pending" && (
            <button className="btn btn-danger" onClick={() => setCancelling(true)}>
              Annuler la commande
            </button>
          )}
        </div>
      </div>

      {order.error && <ErrorBox message={order.error} />}
      {order.loading && !o && <Loading />}

      {o && (
        <>
          {offered ? (
            <div className="offer-banner">
              <strong>Offre de prix du vendeur : {formatFCFA(o.total_ttc)}</strong>
              {Number(o.discount) > 0 && <> (remise de {formatFCFA(o.discount)} sur le prix catalogue)</>}.
              {" "}En l&apos;acceptant, vous passez commande à ce prix : les pièces sont réservées et livrées à
              votre adresse par défaut (modifiable ensuite : retrait en point de retrait, paiement en espèces…).
              Vous pouvez aussi la refuser.
            </div>
          ) : (
            <div className="card card-pad" style={{ marginBottom: 16 }}>
              <OrderTimeline status={o.status} fulfillment={o.fulfillment} />
            </div>
          )}
          {!offered && <ClientFlowBanner o={o} />}
          {o.status === "shipped" && o.fulfillment !== "pickup" && (
            <div className="ship-banner">
              <strong>Votre colis est en route.</strong> Dès qu&apos;il vous est remis, confirmez sa
              réception avec le bouton « J&apos;ai reçu mon colis ».
            </div>
          )}
          {o.status === "delivered" && !o.received_by_client && (
            <div className="rv-banner">
              <div>
                <strong>Le vendeur indique que votre commande a été {o.fulfillment === "pickup" ? "remise" : "livrée"}.</strong>{" "}
                Confirmez sa réception et dites-nous comment s&apos;est passée votre commande.
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setReceiving(true)}>
                ✓ J&apos;ai reçu mon colis
              </button>
            </div>
          )}
          {canRate && (
            <div className="rv-banner">
              <div>
                <strong>Comment s&apos;est passée votre commande ?</strong> Votre avis aide le vendeur à
                améliorer son service.
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setReceiving(true)}>
                ★ Noter le service
              </button>
            </div>
          )}
          {o.review && (
            <div className="card card-pad" style={{ marginBottom: 16 }}>
              <div className="cat-field-label" style={{ marginBottom: 6 }}>Votre avis</div>
              <ReviewCard review={o.review} viewer="client" />
            </div>
          )}
          {o.status === "delivered" && o.received_by_client && <OrderProductRatings orderId={o.id} />}
          {o.status === "delivered" && <ClientReturnsSection orderId={o.id} />}
          {Number(o.discount) > 0 && o.pro_pricing && o.invoice_revision === 0 && o.status !== "cancelled" && !offered && (
            <div className="discount-banner">
              <div>
                <span className="pro-chip sm">PRO</span> <strong>Prix pro appliqué :</strong> vous économisez{" "}
                {formatFCFA(o.discount)} par rapport au prix public.
              </div>
            </div>
          )}
          {Number(o.discount) > 0 && !(o.pro_pricing && o.invoice_revision === 0) && o.status !== "cancelled" && !offered && (
            <div className="discount-banner">
              <div>
                <strong>Le vendeur vous a accordé une remise de {formatFCFA(o.discount)}.</strong> Votre
                nouvelle facture <span className="mono">{o.invoice_number}</span> tient compte des prix
                négociés.
              </div>
              <button className="btn btn-sm" onClick={showInvoice}>
                Voir la facture
              </button>
            </div>
          )}
          {!offered && (
            <div className="card card-pad" style={{ marginBottom: 16 }}>
              <PaymentPanel order={o} viewer="client" onChanged={() => order.reload()} />
            </div>
          )}
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <ShippingInfo order={o} />
          </div>
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <OrderSummaryFields order={o} />
            {o.notes && (
              <div className="cat-field-block">
                <div className="cat-field-label">Votre message</div>
                <div className="cat-prose">{o.notes}</div>
              </div>
            )}
          </div>
          <h2 className="cat-h2">Articles</h2>
          <OrderLinesTable order={o} />
          {o.status === "pending" && (
            <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
              Vous pouvez annuler cette commande tant qu&apos;elle n&apos;a pas été confirmée par le
              vendeur.
            </p>
          )}

          {!offered && <section id="order-chat" className="cat-detail-section">
            <h2 className="cat-h2">Discussion avec le vendeur</h2>
            <div className="card card-pad">
              {showChat ? (
                <ConversationThread
                  viewer="client"
                  deps={[id, o.invoice_revision]}
                  load={() => api.myOrderConversation(id)}
                  onInvoice={() => viewOrderInvoice(o.id, o.invoice_number, "client")}
                  reply={(cid, body, _item, replyTo) => api.replyMyConversation(cid, body, null, id, replyTo)}
                  sendPhoto={(cid, file, caption, replyTo) => api.sendMyPhoto(cid, file, caption, id, replyTo)}
                  itemHref={(iid) => `/boutique/produits/${iid}`}
                  emptyHint="Une question sur cette commande ? Écrivez au vendeur, il vous répondra ici."
                />
              ) : (
                <div className="row-flex" style={{ justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <span className="muted">
                    Échangez avec le vendeur à propos de cette commande (livraison, facture, demande de remise, question…).
                  </span>
                  <button className="btn" onClick={() => setShowChat(true)}>
                    Ouvrir la discussion
                  </button>
                </div>
              )}
            </div>
          </section>}
        </>
      )}

      {receiving && o && (
        <ReviewDialog
          order={o}
          onClose={() => setReceiving(false)}
          onDone={(_u, message) => {
            toast.push(message, "success");
            setReceiving(false);
            order.reload();
          }}
        />
      )}

      {declining && o && (
        <ConfirmDialog
          title="Refuser l'offre"
          message={`Refuser l'offre ${o.invoice_number} ? Vous pourrez continuer à discuter avec le vendeur.`}
          confirmLabel="Refuser l'offre"
          onConfirm={() => answerOffer(false)}
          onCancel={() => setDeclining(false)}
          busy={busy}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          title="Annuler la commande"
          message="Confirmez-vous l'annulation de cette commande ?"
          confirmLabel="Annuler la commande"
          onConfirm={confirmCancel}
          onCancel={() => setCancelling(false)}
          busy={busy}
        />
      )}
    </>
  );
}
