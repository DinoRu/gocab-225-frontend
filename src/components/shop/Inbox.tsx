"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, apiAssetUrl, ApiError } from "@/lib/api";
import { viewOrderInvoice } from "@/components/PdfViewer";
import { formatShortWhen } from "@/lib/shop";
import type {
  ConversationDetail,
  ConversationMessage,
  ConversationSummary,
  MessageItemCard,
  MessageSenderRole,
  Page,
} from "@/lib/types";
import { ErrorBox, Loading } from "@/components/ui";
import { OfferDialog } from "./OfferDialog";
import { ConversationThread } from "./ConversationThread";
import { Avatar, ItemCardView } from "./MessageParts";

const LIST_POLL_MS = 20000;

/**
 * Messagerie en deux panneaux : liste des discussions à gauche, discussion ouverte à droite.
 * La discussion ouverte est dans l'URL (?c=<id>).
 */
export function Inbox({
  viewer,
  list,
  load,
  reply,
  sendPhoto,
  orderHref,
  itemHref,
  toolbar,
  listDeps = [],
  onNew,
  newForm,
  quickReplies,
  onItems,
}: {
  viewer: MessageSenderRole;
  list: () => Promise<Page<ConversationSummary>>;
  load: (id: string) => Promise<ConversationDetail>;
  reply: (id: string, body: string, itemId?: string | null, replyToId?: string | null) => Promise<ConversationDetail>;
  sendPhoto?: (id: string, file: File, caption?: string, replyToId?: string | null) => Promise<ConversationDetail>;
  orderHref: (orderId: string) => string;
  itemHref: (itemId: string) => string;
  toolbar?: ReactNode;
  listDeps?: unknown[];
  onNew?: () => void;
  newForm?: ReactNode; // affiché à la place de la discussion (nouvelle discussion)
  quickReplies?: string[];
  onItems?: (items: ConversationSummary[]) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = params.get("c");
  const [items, setItems] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [threadRev, setThreadRev] = useState(0);
  // Offre de prix depuis une discussion générale (vendeur).
  const [offerConv, setOfferConv] = useState<ConversationDetail | null>(null);

  /** Affiche la facture en vigueur de la commande du message (numéro lu dans l'annonce). */
  function downloadInvoice(_c: ConversationDetail, m: ConversationMessage) {
    const order = m.context_order;
    if (!order) return Promise.resolve();
    const number = m.body.match(/FAC-\d{4}-\d+(?:-R\d+)?/)?.[0] ?? `Facture-${order.order_number}`;
    return viewOrderInvoice(order.id, number, viewer === "admin" ? "admin" : "client");
  }

  const refresh = useCallback(
    async (silent = false) => {
      try {
        const page = await list();
        setItems(page.items);
        onItems?.(page.items);
        setError(null);
      } catch (e) {
        if (!silent) setError(e instanceof ApiError ? e.detail : "Chargement impossible.");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    listDeps,
  );

  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh(true);
    }, LIST_POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const open = (id: string | null) =>
    router.replace(id ? `${pathname}?c=${id}` : pathname, { scroll: false });

  const current = items?.find((c) => c.id === selected) ?? null;
  const shown = (items ?? []).filter((c) => tab === "all" || c.unread_count > 0);
  const unreadTotal = (items ?? []).reduce((n, c) => n + (c.unread_count ? 1 : 0), 0);
  const titleOf = (c: ConversationSummary) => (viewer === "admin" ? c.client.name : "Allô Kickas");

  return (
    <div className={"inbox" + (selected || newForm ? " has-selection" : "")}>
      <aside className="inbox-list">
        <div className="inbox-list-head">
          <div className="inbox-list-title">
            <span>Discussions</span>
            {onNew && (
              <button className="inbox-new-btn" onClick={onNew} title="Nouvelle discussion">
                + Nouvelle
              </button>
            )}
          </div>
          {toolbar}
          <div className="inbox-tabs" role="tablist">
            <button className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>
              Toutes
            </button>
            <button className={tab === "unread" ? "active" : ""} onClick={() => setTab("unread")}>
              Non lues{unreadTotal > 0 && <span className="inbox-tab-count">{unreadTotal}</span>}
            </button>
          </div>
        </div>
        {error && <ErrorBox message={error} />}
        {!items ? (
          <Loading />
        ) : shown.length === 0 ? (
          <div className="inbox-list-empty">
            <ChatIcon />
            <div>{tab === "unread" ? "Aucune discussion non lue" : "Aucune discussion"}</div>
            {viewer === "client" && tab === "all" && (
              <div className="muted">
                Posez une question depuis la fiche d&apos;une pièce ou depuis une commande.
              </div>
            )}
          </div>
        ) : (
          <ul>
            {shown.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={
                    "inbox-item" +
                    (c.id === selected ? " active" : "") +
                    (c.unread_count ? " unread" : "")
                  }
                  onClick={() => open(c.id)}
                >
                  <Avatar
                    name={titleOf(c)}
                    seller={viewer === "client"}
                    size={40}
                    src={viewer === "admin" ? c.client.avatar_url : null}
                  />
                  <div className="inbox-item-main">
                    <div className="inbox-item-top">
                      <span className="inbox-item-title">{titleOf(c)}</span>
                      <span className="inbox-item-when">{formatShortWhen(c.last_message_at)}</span>
                    </div>
                    <div className="inbox-item-preview">
                      <span className="inbox-preview-text">
                        {c.last_sender_role === viewer && <span className="muted">Vous : </span>}
                        {c.last_message_preview}
                      </span>
                      {c.unread_count > 0 && <span className="inbox-badge">{c.unread_count}</span>}
                    </div>
                  </div>
                  {c.last_item?.thumbnail_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="inbox-item-thumb" src={apiAssetUrl(c.last_item.thumbnail_url)} alt="" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className="inbox-thread">
        {newForm ? (
          newForm
        ) : selected ? (
          <ConversationThread
            viewer={viewer}
            deps={[selected, threadRev]}
            load={() => load(selected)}
            onInvoice={downloadInvoice}
            orderHref={orderHref}
            reply={reply}
            sendPhoto={sendPhoto}
            itemHref={itemHref}
            quickReplies={viewer === "client" ? quickReplies : undefined}
            header={(c) => (
              <ThreadHeader
                conv={c}
                viewer={viewer}
                orderHref={orderHref}
                itemHref={itemHref}
                onBack={() => open(null)}
                onOffer={viewer === "admin" ? () => setOfferConv(c) : undefined}
              />
            )}
            onLoaded={(c) =>
              setItems(
                (prev) =>
                  prev?.map((x) =>
                    x.id === c.id
                      ? {
                          ...x,
                          unread_count: 0,
                          last_message_at: c.last_message_at,
                          last_message_preview: c.last_message_preview,
                          last_sender_role: c.last_sender_role,
                          last_item: c.last_item,
                        }
                      : x,
                  ) ?? prev,
              )
            }
          />
        ) : (
          <div className="inbox-placeholder">
            <ChatIcon />
            <div className="inbox-placeholder-title">Vos discussions</div>
            <div className="muted">
              {current === null && items && items.length > 0
                ? "Sélectionnez une discussion pour l'afficher."
                : viewer === "client"
                  ? "Échangez avec le vendeur sur une pièce ou une commande."
                  : "Les questions des clients apparaîtront ici."}
            </div>
          </div>
        )}
      </section>
      {offerConv && (
        <OfferDialog
          conv={offerConv}
          onClose={() => setOfferConv(null)}
          onDone={() => {
            setOfferConv(null);
            setThreadRev((n) => n + 1);
            refresh(true);
          }}
        />
      )}
    </div>
  );
}

function ThreadHeader({
  conv: c,
  viewer,
  orderHref,
  itemHref,
  onBack,
  onOffer,
}: {
  conv: ConversationDetail;
  viewer: MessageSenderRole;
  orderHref: (id: string) => string;
  itemHref: (id: string) => string;
  onBack: () => void;
  onOffer?: () => void;
}) {
  const name = viewer === "admin" ? c.client.name : "Allô Kickas";
  return (
    <div className="thread-head">
      <div className="thread-head-row">
        <button type="button" className="inbox-back" onClick={onBack} aria-label="Retour à la liste">
          ←
        </button>
        <Avatar
          name={name}
          seller={viewer === "client"}
          size={40}
          src={viewer === "admin" ? c.client.avatar_url : null}
        />
        <div className="thread-head-text">
          <div className="thread-head-name">{name}</div>
          <div className="thread-head-sub">
            {viewer === "admin"
              ? "Toutes les questions et commandes du client"
              : "Vos questions et le suivi de vos commandes"}
          </div>
        </div>
        {onOffer && (
          <button type="button" className="btn btn-sm thread-head-action" onClick={onOffer}>
            Faire une offre
          </button>
        )}
      </div>
    </div>
  );
}

export function ChatIcon() {
  return (
    <svg className="chat-ill" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <line x1="8" y1="9" x2="16" y2="9" />
      <line x1="8" y1="13" x2="13" y2="13" />
    </svg>
  );
}
