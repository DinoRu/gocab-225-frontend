"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { api, apiAssetUrl, ApiError } from "@/lib/api";
import { viewOrderInvoice } from "@/components/PdfViewer";
import { formatFCFA } from "@/lib/format";
import { formatDateTime, parseApiDate } from "@/lib/shop";
import type {
  ConversationDetail, ConversationMessage, MessageItemCard, MessageReplyPreview, MessageSenderRole,
} from "@/lib/types";
import { ErrorBox, Loading } from "@/components/ui";
import { notifyMessagesRead } from "@/lib/useUnreadMessages";
import { Avatar, ItemCardView, SendIcon } from "./MessageParts";
import { MessageMenu, reportLabel } from "./MessageActions";

const POLL_MS = 15000;

/**
 * Fil de discussion : bulles, cartes produit jointes, zone de saisie.
 * `load` charge (et marque comme lu) ; `reply` envoie et renvoie le fil à jour.
 * Rafraîchi toutes les 15 s tant que l'onglet est visible.
 *
 * Réponse à un message précis (comme sur WhatsApp) : bouton « Répondre » au survol d'une bulle,
 * double-clic, ou glisser la bulle vers la droite sur écran tactile. La citation s'affiche au-dessus
 * de la réponse ; un clic dessus ramène au message d'origine.
 */
export function ConversationThread({
  load,
  reply,
  viewer,
  deps,
  onLoaded,
  emptyHint,
  itemHref,
  pendingItem,
  onPendingSent,
  quickReplies,
  header,
  onInvoice,
  orderHref,
  sendPhoto,
}: {
  load: () => Promise<ConversationDetail>;
  reply: (
    conversationId: string, body: string, itemId?: string | null, replyToId?: string | null,
  ) => Promise<ConversationDetail>;
  viewer: MessageSenderRole;
  deps: unknown[];
  onLoaded?: (c: ConversationDetail) => void;
  emptyHint?: string;
  itemHref?: (itemId: string) => string;
  pendingItem?: MessageItemCard | null; // pièce jointe au prochain message
  onPendingSent?: () => void; // pièce envoyée ou retirée
  quickReplies?: string[];
  header?: (c: ConversationDetail) => ReactNode;
  /** Affichage de la facture en vigueur d'une commande (messages « nouvelle facture »). */
  onInvoice?: (c: ConversationDetail, m: ConversationMessage) => Promise<void>;
  /** Lien vers la commande issue d'une offre acceptée. */
  orderHref?: (orderId: string) => string;
  /** Envoi d'une photo (carte grise, pièce…) ; le texte saisi sert de légende. */
  sendPhoto?: (
    conversationId: string, file: File, caption?: string, replyToId?: string | null,
  ) => Promise<ConversationDetail>;
}) {
  const [conv, setConv] = useState<ConversationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [replyTo, setReplyTo] = useState<ConversationMessage | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [starredOnly, setStarredOnly] = useState(false);
  const [pinIndex, setPinIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastCount = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const fetchIt = useCallback(async (silent: boolean) => {
    try {
      const c = await loadRef.current();
      setConv((prev) => {
        // Nouveau message reçu (ou premier chargement) : le compteur global doit être recalculé.
        if (!prev || prev.messages.length !== c.messages.length) notifyMessagesRead();
        return c;
      });
      setError(null);
      onLoadedRef.current?.(c);
    } catch (e) {
      if (!silent) setError(e instanceof ApiError ? e.detail : "Chargement impossible.");
    }
  }, []);

  useEffect(() => {
    setConv(null);
    lastCount.current = 0;
    fetchIt(false);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") fetchIt(true);
    }, POLL_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Défile en bas quand de nouveaux messages arrivent.
  useLayoutEffect(() => {
    const n = conv?.messages.length ?? 0;
    if (n !== lastCount.current) {
      lastCount.current = n;
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }
  }, [conv]);

  // Zone de saisie qui s'agrandit avec le texte.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [text]);

  async function send(bodyOverride?: string) {
    const body = (bodyOverride ?? text).trim();
    if (!body || !conv) return;
    setSending(true);
    setError(null);
    try {
      const c = await reply(conv.id, body, pendingItem?.id ?? null, replyTo?.id ?? null);
      setConv(c);
      setReplyTo(null);
      if (bodyOverride === undefined) setText("");
      if (pendingItem) onPendingSent?.();
      onLoadedRef.current?.(c);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Envoi impossible.");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  async function sendFile(file: File) {
    if (!conv || !sendPhoto) return;
    setSending(true);
    setError(null);
    try {
      const c = await sendPhoto(conv.id, file, text.trim() || undefined, replyTo?.id ?? null);
      setConv(c);
      setText("");
      setReplyTo(null);
      onLoadedRef.current?.(c);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Envoi de la photo impossible.");
    } finally {
      setSending(false);
    }
  }

  function startReply(m: ConversationMessage) {
    setReplyTo(m);
    inputRef.current?.focus();
  }

  /** Ramène au message cité et le met en évidence un instant. */
  function jumpTo(id: string) {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-msg-id="${id}"]`);
    if (!el) {
      setError("Ce message n'est plus affiché ici (il appartient peut-être à une autre commande).");
      return;
    }
    // Défile seulement la liste des messages (pas la page entière).
    const list = listRef.current!;
    const top = el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTo({ top: top - list.clientHeight / 2 + el.offsetHeight / 2, behavior: "smooth" });
    setFlash(id);
    window.setTimeout(() => setFlash((f) => (f === id ? null : f)), 1600);
  }

  if (!conv) return error ? <ErrorBox message={error} /> : <Loading />;

  const offerProps = {
    viewer,
    orderHref,
    onError: setError,
    onChanged: () => fetchIt(true),
  };

  const updated = (c: ConversationDetail) => {
    setConv(c);
    onLoadedRef.current?.(c);
  };
  const pins = conv.pinned_messages ?? [];
  const pin = pins.length ? pins[pinIndex % pins.length] : null;
  const starredCount = conv.messages.filter((m) => m.starred).length;
  const shown = starredOnly ? conv.messages.filter((m) => m.starred) : conv.messages;

  let lastDay = "";
  // Par commande, seule la dernière facture émise est en vigueur ; les précédentes sont remplacées.
  const lastInvoiceIds = new Set<string>();
  const seenOrders = new Set<string>();
  for (const m of [...conv.messages].reverse()) {
    if (m.kind !== "invoice") continue;
    const key = m.context_order?.id ?? "";
    if (!seenOrders.has(key)) {
      seenOrders.add(key);
      lastInvoiceIds.add(m.id);
    }
  }
  // Discussion complète : étiquette « Commande … » quand le sujet change d'un message à l'autre.
  const showContext = !conv.focus_order;
  const otherName = viewer === "client" ? "Allô Kickas" : conv.client.name;

  return (
    <div className="thread">
      {header?.(conv)}
      {(pin || starredCount > 0) && (
        <div className="thread-bar">
          {pin ? (
            <button
              type="button"
              className="thread-pin"
              onClick={() => {
                setStarredOnly(false);
                window.setTimeout(() => jumpTo(pin.id), 0);
                setPinIndex((i) => i + 1); // le clic suivant montre l'épinglé suivant
              }}
              title="Aller au message épinglé"
            >
              <span aria-hidden="true">📌</span>
              <span className="thread-pin-text">
                {pins.length > 1 && <b>{(pinIndex % pins.length) + 1}/{pins.length} · </b>}
                {pin.kind === "photo" && (!pin.body || pin.body === "📷 Photo") ? "📷 Photo" : pin.body}
              </span>
            </button>
          ) : (
            <span />
          )}
          {starredCount > 0 && (
            <button
              type="button"
              className={"thread-star-filter" + (starredOnly ? " is-on" : "")}
              onClick={() => setStarredOnly((v) => !v)}
              aria-pressed={starredOnly}
              title={starredOnly ? "Afficher toute la discussion" : "Afficher seulement les messages importants"}
            >
              ★ {starredOnly ? "Tous les messages" : `Importants (${starredCount})`}
            </button>
          )}
        </div>
      )}
      <div className="thread-list" ref={listRef}>
        {starredOnly && shown.length === 0 && <div className="thread-empty muted">Aucun message important.</div>}
        {conv.messages.length === 0 && (
          <div className="thread-empty">
            <Avatar
              name={otherName}
              seller={viewer === "client"}
              size={44}
              src={viewer === "admin" ? conv.client.avatar_url : null}
            />
            <div className="muted">{emptyHint ?? "Aucun message pour l'instant."}</div>
          </div>
        )}
        {shown.map((m, i) => {
          const d = parseApiDate(m.created_at);
          const day = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
          const sep = day !== lastDay ? ((lastDay = day), day) : null;
          const mine = m.sender_role === viewer;
          const prev = shown[i - 1];
          // Regroupe les messages consécutifs du même côté : avatar seulement sur le premier.
          const ctx = m.context_order?.id ?? null;
          const ctxChanged = showContext && ctx !== null && (sep !== null || (prev?.context_order?.id ?? null) !== ctx);
          const grouped = !sep && !ctxChanged && prev && prev.sender_role === m.sender_role;
          const quote = m.reply_to ? (
            <QuoteView q={m.reply_to} viewer={viewer} otherName={otherName} onClick={() => jumpTo(m.reply_to!.id)} />
          ) : null;
          return (
            <div key={m.id} data-msg-id={m.id} className={flash === m.id ? "msg-flash" : undefined}>
              {sep && <div className="thread-day"><span>{sep}</span></div>}
              {ctxChanged && m.context_order && (
                <div className="thread-context">
                  {orderHref ? (
                    <Link href={orderHref(m.context_order.id)}>
                      Commande <span className="mono">{m.context_order.order_number}</span> →
                    </Link>
                  ) : (
                    <span>
                      Commande <span className="mono">{m.context_order.order_number}</span>
                    </span>
                  )}
                </div>
              )}
              <div
                className={"msg" + (mine ? " mine" : " theirs") + (grouped ? " grouped" : "")}
                onDoubleClick={() => !m.deleted && startReply(m)}
                {...(m.deleted ? {} : swipeToReply(() => startReply(m)))}
              >
                {!mine && (
                  <span className="msg-avatar-slot">
                    {!grouped && (
                      <Avatar
                        name={m.sender_name ?? otherName}
                        seller={m.sender_role === "admin"}
                        size={30}
                        src={
                          m.sender_role === "client"
                            ? m.sender_avatar_url ?? conv.client.avatar_url
                            : null
                        }
                      />
                    )}
                  </span>
                )}
                <div className="msg-col">
                  {!mine && !grouped && m.sender_name && <div className="msg-name">{m.sender_name}</div>}
                  {m.reply_to && (m.kind === "offer" || m.kind === "invoice") && quote}
                  {m.item && (
                    <ItemCardView item={m.item} href={itemHref?.(m.item.id)} variant="bubble" />
                  )}
                  {m.forwarded && !m.deleted && <div className="msg-forwarded">↪ Transféré</div>}
                  {m.deleted ? (
                    <div className="msg-bubble msg-deleted">🚫 {mine ? "Vous avez supprimé ce message" : "Ce message a été supprimé"}</div>
                  ) : m.kind === "offer" && m.order ? (
                    <OfferBubble m={m} {...offerProps} />
                  ) : m.kind === "invoice" ? (
                    <div className="msg-bubble msg-invoice">
                      <div className="msg-invoice-head">
                        <InvoiceIcon /> Nouvelle facture
                      </div>
                      <div className="msg-invoice-body">{m.body}</div>
                      {lastInvoiceIds.has(m.id) && onInvoice ? (
                        <button
                          type="button"
                          className="btn btn-sm msg-invoice-btn"
                          disabled={downloading}
                          onClick={async () => {
                            setDownloading(true);
                            try {
                              await onInvoice(conv, m);
                            } catch (e) {
                              setError(e instanceof ApiError ? e.detail : "Facture indisponible.");
                            } finally {
                              setDownloading(false);
                            }
                          }}
                        >
                          {downloading ? "Ouverture…" : "Voir la facture"}
                        </button>
                      ) : !lastInvoiceIds.has(m.id) ? (
                        <div className="msg-invoice-old">Remplacée par une facture plus récente.</div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="msg-bubble">
                      {quote}
                      {m.photo_url && (
                        <a className="msg-photo" href={apiAssetUrl(m.photo_url)} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={apiAssetUrl(m.photo_thumbnail_url ?? m.photo_url)} alt="Photo jointe" loading="lazy" />
                        </a>
                      )}
                      {m.kind === "photo" && m.body === "📷 Photo" ? null : m.body}
                    </div>
                  )}
                  {viewer === "admin" && (m.reports?.length ?? 0) > 0 && (
                    <div className="msg-reported" title={m.reports!.map((r) => r.comment).filter(Boolean).join(" · ") || undefined}>
                      ⚑ Signalé par {m.reports![0].reporter_role === "client" ? "le client" : "l'équipe"} :{" "}
                      {m.reports!.map((r) => reportLabel(r.reason)).join(", ")}
                    </div>
                  )}
                  <div className="msg-meta" title={formatDateTime(m.created_at)}>
                    {m.pinned && <span className="msg-meta-icon" title="Épinglé">📌</span>}
                    {m.starred && <span className="msg-meta-icon msg-meta-star" title="Important">★</span>}
                    {m.reported && viewer === "client" && <span className="msg-meta-icon" title="Vous avez signalé ce message">⚑</span>}
                    {d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                <div className="msg-actions">
                  {!m.deleted && (
                  <button
                    type="button"
                    className="msg-reply-btn"
                    onClick={() => startReply(m)}
                    aria-label="Répondre à ce message"
                    title="Répondre"
                  >
                    <ReplyIcon />
                  </button>
                  )}
                  <MessageMenu m={m} conv={conv} viewer={viewer} onReply={() => startReply(m)} onUpdated={updated} onError={setError} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {error && <ErrorBox message={error} />}

      {quickReplies && quickReplies.length > 0 && (conv.messages.length === 0 || !!pendingItem) && (
        <div className="quick-replies">
          {quickReplies.map((q) => (
            <button key={q} type="button" className="quick-reply" disabled={sending} onClick={() => setText(q)}>
              {q}
            </button>
          ))}
        </div>
      )}

      <div className="composer">
        {replyTo && (
          <div className="composer-reply">
            <QuoteView q={toPreview(replyTo)} viewer={viewer} otherName={otherName} onClick={() => jumpTo(replyTo.id)} />
            <button
              type="button"
              className="composer-reply-close"
              onClick={() => setReplyTo(null)}
              aria-label="Annuler la réponse"
              title="Annuler la réponse (Échap)"
            >
              ×
            </button>
          </div>
        )}
        {pendingItem && (
          <ItemCardView item={pendingItem} variant="compose" onRemove={onPendingSent} />
        )}
        <div className="composer-row">
          {sendPhoto && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) sendFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="thread-attach"
                onClick={() => fileRef.current?.click()}
                disabled={sending}
                aria-label="Joindre une photo"
                title="Joindre une photo (carte grise, pièce…) — le texte saisi sert de légende"
              >
                📷
              </button>
            </>
          )}
          <textarea
            ref={inputRef}
            className="composer-input"
            rows={1}
            maxLength={5000}
            placeholder={replyTo ? "Votre réponse…" : "Écrivez votre message…"}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && replyTo) {
                e.preventDefault();
                setReplyTo(null);
                return;
              }
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            disabled={sending}
          />
          <button
            className="composer-send"
            onClick={() => send()}
            disabled={sending || !text.trim()}
            aria-label="Envoyer"
            title="Envoyer (Entrée)"
          >
            <SendIcon />
          </button>
        </div>
        <div className="composer-hint">Entrée pour envoyer · Maj+Entrée pour aller à la ligne</div>
      </div>
    </div>
  );
}

function toPreview(m: ConversationMessage): MessageReplyPreview {
  return {
    id: m.id,
    sender_role: m.sender_role,
    sender_name: m.sender_name,
    body: m.kind === "offer" && m.order ? `Offre de prix ${m.order.invoice_number}` : m.body,
    kind: m.kind,
    photo_thumbnail_url: m.photo_thumbnail_url,
    item_designation: m.item?.designation ?? null,
  };
}

/** Citation d'un message (au-dessus d'une réponse, ou dans la zone de saisie). */
function QuoteView({
  q,
  viewer,
  otherName,
  onClick,
}: {
  q: MessageReplyPreview;
  viewer: MessageSenderRole;
  otherName: string;
  onClick?: () => void;
}) {
  const who = q.sender_role === viewer ? "Vous" : q.sender_name || otherName;
  const text =
    q.kind === "photo" && (!q.body || q.body === "📷 Photo")
      ? "📷 Photo"
      : q.item_designation && !q.body
        ? q.item_designation
        : q.body;
  return (
    <button
      type="button"
      className={"msg-quote" + (q.sender_role === "admin" ? " is-seller" : " is-client")}
      onClick={onClick}
      title="Voir le message d'origine"
    >
      <span className="msg-quote-text">
        <span className="msg-quote-who">{who}</span>
        <span className="msg-quote-body">{text}</span>
      </span>
      {q.photo_thumbnail_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="msg-quote-thumb" src={apiAssetUrl(q.photo_thumbnail_url)} alt="" />
      )}
    </button>
  );
}

/** Glisser une bulle vers la droite (écran tactile) pour y répondre, comme sur WhatsApp. */
function swipeToReply(onReply: () => void) {
  let x0 = 0;
  let y0 = 0;
  let el: HTMLElement | null = null;
  const reset = () => {
    if (el) {
      el.style.transition = "transform .18s ease";
      el.style.transform = "";
    }
    el = null;
  };
  return {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      el = e.currentTarget;
      el.style.transition = "none";
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      if (!el) return;
      const dx = e.touches[0].clientX - x0;
      const dy = e.touches[0].clientY - y0;
      if (Math.abs(dy) > Math.abs(dx)) return reset(); // défilement vertical : on laisse faire
      el.style.transform = `translateX(${Math.max(0, Math.min(dx, 72))}px)`;
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      const dx = (e.changedTouches[0]?.clientX ?? x0) - x0;
      reset();
      if (dx > 56) onReply();
    },
  };
}

function ReplyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 14 4 9 9 4" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  );
}

function InvoiceIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

const OFFER_STATE: Record<string, { label: string; cls: string }> = {
  offered: { label: "En attente de réponse", cls: "is-open" },
  cancelled: { label: "Refusée ou retirée", cls: "is-closed" },
};

/** Offre de prix du vendeur : facture proposée, que le client accepte (commande) ou refuse. */
function OfferBubble({
  m,
  viewer,
  orderHref,
  onError,
  onChanged,
}: {
  m: ConversationMessage;
  viewer: MessageSenderRole;
  orderHref?: (orderId: string) => string;
  onError: (e: string | null) => void;
  onChanged: () => Promise<void> | void;
}) {
  const o = m.order!;
  const [busy, setBusy] = useState<null | "pdf" | "accept" | "decline">(null);
  const state = OFFER_STATE[o.status] ?? { label: "Acceptée", cls: "is-accepted" };
  const discount = Number(o.discount);

  async function run(kind: "pdf" | "accept" | "decline") {
    if (kind === "decline" && !window.confirm(`Refuser l'offre ${o.invoice_number} ?`)) return;
    setBusy(kind);
    onError(null);
    try {
      if (kind === "pdf") {
        await viewOrderInvoice(o.id, o.invoice_number, viewer === "admin" ? "admin" : "client",
          o.status === "offered" || o.status === "cancelled" ? `Offre ${o.invoice_number}` : undefined);
      } else {
        await (kind === "accept" ? api.acceptOffer(o.id) : api.declineOffer(o.id));
        await onChanged();
      }
    } catch (e) {
      onError(e instanceof ApiError ? e.detail : "Action impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={"msg-bubble msg-offer " + state.cls}>
      <div className="msg-offer-head">
        <span className="msg-offer-title">
          <TagIcon /> Offre de prix
        </span>
        <span className="msg-offer-state">{state.label}</span>
      </div>
      <div className="msg-offer-total">
        <strong>{formatFCFA(Number(o.total_ttc))}</strong>
        {discount > 0 && <span> · remise de {formatFCFA(discount)}</span>}
        <span className="muted"> · {o.lines} pièce{o.lines > 1 ? "s" : ""}</span>
      </div>
      <div className="msg-invoice-body">{m.body}</div>
      <div className="msg-offer-actions">
        {viewer === "client" && o.status === "offered" && (
          <>
            <button type="button" className="btn btn-sm btn-primary" disabled={!!busy} onClick={() => run("accept")}>
              {busy === "accept" ? "…" : "Accepter et commander"}
            </button>
            <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => run("decline")}>
              {busy === "decline" ? "…" : "Refuser"}
            </button>
          </>
        )}
        <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => run("pdf")}>
          {busy === "pdf" ? "Ouverture…" : o.status === "offered" || o.status === "cancelled" ? "Voir l'offre" : "Voir la facture"}
        </button>
        {orderHref && o.status !== "offered" && o.status !== "cancelled" && (
          <Link className="btn btn-sm" href={orderHref(o.id)}>
            Commande <span className="mono">{o.order_number}</span> →
          </Link>
        )}
      </div>
    </div>
  );
}

function TagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
      <circle cx="7" cy="7" r="1.5" />
    </svg>
  );
}
