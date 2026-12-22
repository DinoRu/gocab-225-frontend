"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { viewOrderInvoice } from "@/components/PdfViewer";
import type { MessageItemCard, ShopOrder, ShopProductDetail } from "@/lib/types";
import Link from "next/link";
import { formatDate, formatFCFA } from "@/lib/format";
import { OrderStatusBadge } from "@/components/shop/OrderParts";
import { EmptyState, Loading } from "@/components/ui";
import { ConversationThread } from "@/components/shop/ConversationThread";
import { useCart } from "@/components/shop/CartContext";

// Questions fréquentes proposées en un clic.
const PRODUCT_QUESTIONS = [
  "Cette pièce est-elle compatible avec mon véhicule ?",
  "Quel est le délai de livraison ?",
  "Avez-vous plusieurs pièces en stock ?",
  "Pouvez-vous m'envoyer plus de photos ?",
  "S'agit-il d'une pièce d'origine ?",
];
const GENERAL_QUESTIONS = [
  "Je cherche une pièce qui n'est pas dans le catalogue.",
  "Livrez-vous dans ma commune ?",
  "Quels sont les moyens de paiement ?",
];

function toCard(p: ShopProductDetail): MessageItemCard {
  return {
    id: p.id,
    reference: p.reference,
    designation: p.designation,
    manufacturer: p.manufacturer,
    thumbnail_url: p.photos[0]?.thumbnail_url ?? p.thumbnail_url,
    price_ttc: p.price_ttc,
    is_published: true,
  };
}

export default function ClientMessagesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ClientMessages />
    </Suspense>
  );
}

/**
 * Une seule discussion avec le vendeur : questions sur les pièces et suivi des commandes.
 * Depuis une fiche produit (?produit=<id>), la pièce est jointe au prochain message.
 */
function ClientMessages() {
  const { enabled } = useCart();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const productId = params.get("produit");
  const [product, setProduct] = useState<MessageItemCard | null>(null);
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);

  useEffect(() => {
    if (!enabled) return;
    api.myOrders({ limit: 3 }).then((p) => setOrders(p.items)).catch(() => setOrders([]));
  }, [enabled]);

  useEffect(() => {
    if (!productId) {
      setProduct(null);
      return;
    }
    api
      .shopProduct(productId)
      .then((p) => setProduct(toCard(p)))
      .catch(() => setProduct(null));
  }, [productId]);

  if (!enabled) {
    return (
      <div className="card">
        <EmptyState message="La messagerie est réservée aux comptes client." />
      </div>
    );
  }

  const clearProduct = () => {
    setProduct(null);
    router.replace(pathname, { scroll: false });
  };

  return (
    <div className="msgx">
      <section className="msgx-chat">
        <ConversationThread
          viewer="client"
          deps={[]}
          load={() => api.myDiscussion()}
          reply={(id, body, itemId, replyTo) => api.replyMyConversation(id, body, itemId, null, replyTo)}
          sendPhoto={(id, file, caption, replyTo) => api.sendMyPhoto(id, file, caption, null, replyTo)}
          orderHref={(id) => `/boutique/commandes/${id}`}
          itemHref={(id) => `/boutique/produits/${id}`}
          onInvoice={async (_c, m) => {
            if (!m.context_order) return;
            const number = m.body.match(/FAC-\d{4}-\d+(?:-R\d+)?/)?.[0] ?? `Facture-${m.context_order.order_number}`;
            await viewOrderInvoice(m.context_order.id, number, "client");
          }}
          pendingItem={product}
          onPendingSent={clearProduct}
          quickReplies={product ? PRODUCT_QUESTIONS : GENERAL_QUESTIONS}
          emptyHint="Bonjour 👋 Une question sur une pièce ou une commande ? Écrivez-nous, nous vous répondons ici."
          header={() => (
            <div className="thread-head msgx-head">
              <div className="thread-head-row">
                <span className="msgx-seller-logo" aria-hidden="true">
                  <GearIcon />
                </span>
                <div className="thread-head-text">
                  <div className="thread-head-name">Allô Kickas</div>
                  <div className="thread-head-sub">
                    <span className="msgx-dot" aria-hidden="true" /> Conseillers pièces auto · réponse en général sous quelques heures
                  </div>
                </div>
              </div>
            </div>
          )}
        />
      </section>

      <aside className="msgx-side">
        <div className="card msgx-card msgx-seller">
          <span className="msgx-seller-logo lg" aria-hidden="true">
            <GearIcon />
          </span>
          <strong>Vendeur Kickas</strong>
          <span className="muted">Pièces neuves et d&apos;occasion contrôlée · Abidjan</span>
          <ul className="msgx-facts">
            <li><b>Quelques heures</b><span>Délai de réponse habituel</span></li>
            <li><b>Photos acceptées</b><span>Pièce, référence, carte grise</span></li>
          </ul>
        </div>

        <div className="card msgx-card">
          <h3>Pour une réponse rapide</h3>
          <ul className="msgx-tips">
            <li><span>📷</span>Une photo de la pièce usée, ou de sa référence gravée</li>
            <li><span>🪪</span>Votre carte grise : le VIN (champ E) identifie la bonne pièce</li>
            <li><span>🚗</span>Marque, modèle, année et motorisation du véhicule</li>
          </ul>
        </div>

        <div className="card msgx-card">
          <div className="msgx-card-head">
            <h3>Mes commandes récentes</h3>
            <Link href="/boutique/commandes" className="btn-link">Tout voir</Link>
          </div>
          {!orders ? (
            <Loading />
          ) : orders.length === 0 ? (
            <div className="muted" style={{ fontSize: 13 }}>Aucune commande pour le moment.</div>
          ) : (
            <ul className="msgx-orders">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/boutique/commandes/${o.id}`}>
                    <span>
                      <span className="mono msgx-order-num">{o.order_number}</span>
                      <span className="muted">{formatDate(o.order_date)} · {formatFCFA(o.total_ttc)}</span>
                    </span>
                    <OrderStatusBadge status={o.status} fulfillment={o.fulfillment} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

function GearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
