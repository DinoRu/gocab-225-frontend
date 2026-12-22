"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { OrderReview, ReviewInput, ShopOrder } from "@/lib/types";
import { ErrorBox, Modal } from "@/components/ui";

const RATING_WORDS = ["", "Très insatisfaisant", "Insatisfaisant", "Correct", "Satisfaisant", "Très satisfaisant"];

/** Appréciation d'une note (1 à 5, moyenne arrondie) : « Très satisfaisant », « Correct »… */
export function appreciation(value: number): string {
  const n = Math.min(5, Math.max(1, Math.round(value)));
  return RATING_WORDS[n];
}

/** Appréciation affichée en pastille colorée (vert → rouge). */
export function Appreciation({ value, size = "md" }: { value: number; size?: "sm" | "md" }) {
  const n = Math.min(5, Math.max(1, Math.round(value)));
  return <span className={`appr appr-${n}${size === "sm" ? " appr-sm" : ""}`}>{RATING_WORDS[n]}</span>;
}

/** Étoiles en lecture seule. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const v = Math.round(value * 2) / 2;
  return (
    <span className="stars" style={{ fontSize: size }} aria-label={`${value} sur 5`} title={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= v ? "on" : n - 0.5 === v ? "half" : ""}>
          ★
        </span>
      ))}
    </span>
  );
}

/** Saisie d'une note de 1 à 5 étoiles (clavier : flèches). */
export function StarInput({
  value,
  onChange,
  label,
  size = 28,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
  size?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  return (
    <div className="star-input" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(null)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
          className={n <= shown ? "on" : ""}
          style={{ fontSize: size }}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(value === n ? null : n)}
        >
          ★
        </button>
      ))}
      <span className="star-word">{shown ? RATING_WORDS[shown] : ""}</span>
    </div>
  );
}

/**
 * Réception + avis. Si le client n'a pas encore confirmé la réception, le dialogue la confirme
 * (l'avis est alors facultatif) ; sinon il sert à donner ou modifier son avis.
 */
export function ReviewDialog({
  order,
  onClose,
  onDone,
}: {
  order: ShopOrder;
  onClose: () => void;
  onDone: (o: ShopOrder, message: string) => void;
}) {
  const confirming = !order.received_by_client;
  const r = order.review;
  const [f, setF] = useState<{ rating: number | null } & Omit<ReviewInput, "rating">>({
    rating: r?.rating ?? null,
    delivery_rating: r?.delivery_rating ?? null,
    product_rating: r?.product_rating ?? null,
    comment: r?.comment ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const pickup = order.fulfillment === "pickup";

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      let o = order;
      if (confirming) o = await api.confirmOrderReceived(order.id);
      if (f.rating) {
        o = await api.saveMyOrderReview(order.id, {
          rating: f.rating,
          delivery_rating: f.delivery_rating,
          product_rating: f.product_rating,
          comment: f.comment?.trim() || null,
        });
      }
      onDone(
        o,
        confirming
          ? f.rating
            ? "Merci ! Réception confirmée et avis envoyé."
            : "Merci ! Réception du colis confirmée."
          : r
            ? "Votre avis a été mis à jour."
            : "Merci pour votre avis !",
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Action impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={confirming ? "Confirmer la réception" : r ? "Modifier mon avis" : "Donner mon avis"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || (!confirming && !f.rating)}>
            {busy
              ? "…"
              : confirming
                ? f.rating
                  ? "Confirmer et envoyer mon avis"
                  : "Oui, j'ai reçu mon colis"
                : "Envoyer mon avis"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      {confirming && (
        <p style={{ marginTop: 0 }}>
          Confirmez-vous avoir bien reçu votre commande <span className="mono">{order.order_number}</span> ?
        </p>
      )}
      <div className="rv-form">
        <div className="rv-main">
          <div className="rv-q">
            {confirming ? "Notez votre expérience (facultatif)" : "Comment s'est passée votre commande ?"}
          </div>
          <StarInput value={f.rating} onChange={(v) => set({ rating: v })} label="Note globale" size={34} />
        </div>
        {f.rating && (
          <>
            <div className="rv-sub">
              <span>{pickup ? "Retrait au point de retrait" : "Livraison"}</span>
              <StarInput
                value={f.delivery_rating}
                onChange={(v) => set({ delivery_rating: v })}
                label={pickup ? "Note du retrait" : "Note de la livraison"}
                size={20}
              />
            </div>
            <div className="rv-sub">
              <span>Pièces conformes à la commande</span>
              <StarInput
                value={f.product_rating}
                onChange={(v) => set({ product_rating: v })}
                label="Note des pièces"
                size={20}
              />
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="rv-comment">Votre commentaire</label>
              <textarea
                id="rv-comment"
                className="input"
                rows={3}
                maxLength={2000}
                value={f.comment ?? ""}
                onChange={(e) => set({ comment: e.target.value })}
                placeholder="Ce qui vous a plu, ce que nous pouvons améliorer…"
              />
            </div>
          </>
        )}
      </div>
      {!r && (
        <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
          Votre avis est transmis au vendeur.{" "}
          <strong>Une fois envoyé, il ne pourra plus être modifié ni supprimé.</strong>
        </p>
      )}
    </Modal>
  );
}

/** Avis affiché (côté client ou admin), avec la réponse du vendeur ; l'admin peut y répondre. */
export function ReviewCard({
  review,
  viewer,
  onEdit,
  onReplied,
}: {
  review: OrderReview;
  viewer: "client" | "admin";
  onEdit?: () => void;
  onReplied?: (r: OrderReview) => void;
}) {
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(review.admin_reply ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pickup = review.fulfillment === "pickup";

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.replyReview(review.order_id, reply);
      setReplying(false);
      onReplied?.(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rv-card">
      <div className="rv-head">
        <Stars value={review.rating} size={18} />
        <Appreciation value={review.rating} />
        <span className="muted" style={{ fontSize: 12 }}>
          {viewer === "admin" ? `${review.client.name} · ` : ""}le {formatDate(review.created_at)}
          {review.updated_at !== review.created_at && review.updated_at.slice(0, 16) !== review.created_at.slice(0, 16) && " (modifié)"}
        </span>
        {viewer === "client" && review.editable && onEdit && (
          <button className="btn btn-sm" style={{ marginLeft: "auto" }} onClick={onEdit}>
            Modifier
          </button>
        )}
      </div>
      {(review.delivery_rating || review.product_rating) && (
        <div className="rv-subs">
          {review.delivery_rating && (
            <span>
              {pickup ? "Retrait" : "Livraison"} <Stars value={review.delivery_rating} size={13} />
            </span>
          )}
          {review.product_rating && (
            <span>
              Pièces <Stars value={review.product_rating} size={13} />
            </span>
          )}
        </div>
      )}
      {review.comment && <div className="rv-comment">« {review.comment} »</div>}
      {review.admin_reply && !replying && (
        <div className="rv-reply">
          <div className="rv-reply-head">
            Réponse du vendeur{review.replied_at && ` · ${formatDate(review.replied_at)}`}
            {viewer === "admin" && (
              <button className="btn-link" style={{ marginLeft: 8 }} onClick={() => setReplying(true)}>
                Modifier
              </button>
            )}
          </div>
          <div>{review.admin_reply}</div>
        </div>
      )}
      {viewer === "admin" && !review.admin_reply && !replying && (
        <button className="btn btn-sm" style={{ marginTop: 8, alignSelf: "flex-start" }} onClick={() => setReplying(true)}>
          Répondre au client
        </button>
      )}
      {replying && (
        <div style={{ marginTop: 10 }}>
          {error && <ErrorBox message={error} />}
          <textarea
            className="input"
            rows={3}
            maxLength={2000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Merci pour votre retour…"
            autoFocus
            aria-label="Réponse au client"
          />
          <div className="row-flex" style={{ gap: 8, marginTop: 6, justifyContent: "flex-end" }}>
            <button className="btn btn-sm" onClick={() => setReplying(false)} disabled={busy}>
              Annuler
            </button>
            <button className="btn btn-sm btn-primary" onClick={send} disabled={busy || !reply.trim()}>
              {busy ? "…" : "Envoyer la réponse"}
            </button>
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
            La réponse est aussi envoyée au client dans la discussion de la commande.
          </div>
        </div>
      )}
    </div>
  );
}
