"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { ConversationDetail, ConversationMessage, ConversationSummary, MessageReportReason, MessageSenderRole } from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";
import { LEGAL_CONTACT } from "@/components/LegalPage";

// Menu d'actions d'un message (comme sur WhatsApp) : répondre, WhatsApp, copier, transférer,
// épingler, important, signaler, supprimer. Les actions qui changent le fil renvoient la discussion
// à jour, passée à `onUpdated`.

export const REPORT_REASONS: { value: MessageReportReason; label: string }[] = [
  { value: "inappropriate", label: "Contenu inapproprié" },
  { value: "scam", label: "Arnaque ou fraude" },
  { value: "harassment", label: "Harcèlement ou insultes" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Autre" },
];

export const reportLabel = (r: string) => REPORT_REASONS.find((x) => x.value === r)?.label ?? r;

/** Lien wa.me : numéro ivoirien local (10 chiffres) complété par l'indicatif 225. */
export function whatsappLink(phone: string, text: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "225" + digits;
  if (digits.length < 11) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function quoteText(m: ConversationMessage): string {
  if (m.body && !(m.kind === "photo" && m.body === "📷 Photo")) return m.body;
  if (m.item) return m.item.designation;
  return m.kind === "photo" ? "Photo" : "";
}

type Dialog = null | "report" | "delete" | "forward";

export function MessageMenu({
  m,
  conv,
  viewer,
  onReply,
  onUpdated,
  onError,
}: {
  m: ConversationMessage;
  conv: ConversationDetail;
  viewer: MessageSenderRole;
  onReply: () => void;
  onUpdated: (c: ConversationDetail) => void;
  onError: (e: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  // Menu en position fixe (la liste des messages défile et le couperait) : sous le bouton, ou au-dessus
  // s'il n'y a pas la place, aligné du côté de la bulle.
  const [pos, setPos] = useState<React.CSSProperties>({});
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const orderId = conv.focus_order?.id ?? null;
  const mine = m.sender_role === viewer;
  const text = quoteText(m);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const shut = () => setOpen(false); // le menu est fixe : il se ferme si la liste défile
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    document.addEventListener("scroll", shut, true);
    window.addEventListener("resize", shut);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
      document.removeEventListener("scroll", shut, true);
      window.removeEventListener("resize", shut);
    };
  }, [open]);

  async function run(fn: () => Promise<ConversationDetail>, done?: string) {
    setOpen(false);
    setBusy(true);
    onError(null);
    try {
      onUpdated(await fn());
      if (done) toast.push(done, "success");
    } catch (e) {
      onError(e instanceof ApiError ? e.detail : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  const wa =
    viewer === "client"
      ? whatsappLink(LEGAL_CONTACT.whatsapp, `Bonjour Kickas, à propos de ce message : « ${text} »`)
      : conv.client.phone
        ? whatsappLink(conv.client.phone, text)
        : null;

  async function copy() {
    setOpen(false);
    try {
      await navigator.clipboard.writeText(m.body);
      toast.push("Texte copié.", "success");
    } catch {
      onError("Copie impossible : sélectionnez le texte à la main.");
    }
  }

  async function forward() {
    setOpen(false);
    if (viewer === "admin") return setDialog("forward");
    // Client : partage vers une autre application (WhatsApp, SMS, e-mail…) ou copie.
    const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ text });
      } catch {
        /* partage annulé */
      }
    } else {
      await navigator.clipboard.writeText(text).catch(() => undefined);
      toast.push("Texte copié : collez-le où vous voulez le transférer.", "info");
    }
  }

  const all: { label: string; icon: string; onClick: () => void; danger?: boolean; hidden?: boolean; disabled?: boolean }[] = [
    { label: "Répondre", icon: "↩", onClick: () => (setOpen(false), onReply()) },
    {
      label: viewer === "client" ? "Envoyer sur WhatsApp" : "Écrire au client sur WhatsApp",
      icon: "🟢",
      hidden: !wa,
      onClick: () => (setOpen(false), window.open(wa!, "_blank", "noopener,noreferrer")),
    },
    { label: "Copier", icon: "⧉", hidden: !m.body || (m.kind === "photo" && m.body === "📷 Photo"), onClick: copy },
    {
      label: "Transférer",
      icon: "↪",
      hidden: m.kind === "offer" || m.kind === "invoice" || !text,
      onClick: forward,
    },
    {
      label: m.pinned ? "Désépingler" : "Épingler",
      icon: "📌",
      onClick: () =>
        run(
          () => api.setMessagePin(viewer, conv.id, m.id, !m.pinned, orderId),
          m.pinned ? "Message désépinglé." : "Message épinglé en haut de la discussion.",
        ),
    },
    {
      label: m.starred ? "Retirer des importants" : "Marquer comme important",
      icon: "★",
      onClick: () => run(() => api.setMessageStar(viewer, conv.id, m.id, !m.starred, orderId)),
    },
    {
      label: m.reported ? "Signalé" : "Signaler",
      icon: "⚑",
      hidden: mine,
      disabled: m.reported,
      onClick: () => (setOpen(false), setDialog("report")),
    },
    { label: "Supprimer", icon: "🗑", danger: true, onClick: () => (setOpen(false), setDialog("delete")) },
  ];
  // Message supprimé pour tous : on peut seulement le retirer de son écran.
  const items = m.deleted ? all.filter((i) => i.label === "Supprimer") : all;

  return (
    <div className="msg-menu" ref={ref}>
      <button
        type="button"
        className="msg-reply-btn"
        onClick={() => {
          const r = ref.current?.getBoundingClientRect();
          if (r) {
            const below = window.innerHeight - r.bottom;
            const vertical = below >= 340 || below >= r.top ? { top: r.bottom + 4 } : { bottom: window.innerHeight - r.top + 4 };
            const horizontal = mine ? { right: Math.max(8, window.innerWidth - r.right) } : { left: Math.max(8, r.left) };
            setPos({ ...vertical, ...horizontal, maxHeight: Math.max(below, r.top) - 16 });
          }
          setOpen((o) => !o);
        }}
        aria-label="Plus d'actions"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Plus d'actions"
        disabled={busy}
      >
        ⋯
      </button>
      {open && (
        <div className="msg-menu-list" role="menu" style={pos}>
          {items
            .filter((i) => !i.hidden)
            .map((i) => (
              <button
                key={i.label}
                type="button"
                role="menuitem"
                className={"msg-menu-item" + (i.danger ? " danger" : "")}
                onClick={i.onClick}
                disabled={i.disabled}
              >
                <span className="msg-menu-icon" aria-hidden="true">{i.icon}</span>
                {i.label}
              </button>
            ))}
        </div>
      )}

      {dialog === "report" && (
        <ReportDialog
          onClose={() => setDialog(null)}
          onSubmit={(reason, comment) =>
            run(
              () => api.reportMessage(viewer, conv.id, m.id, reason, comment, orderId),
              "Merci : le message a été signalé à l'équipe Kickas.",
            ).then(() => setDialog(null))
          }
        />
      )}
      {dialog === "delete" && (
        <Modal title="Supprimer le message ?" onClose={() => setDialog(null)}>
          <p className="muted" style={{ marginTop: 0 }}>
            {m.can_delete
              ? "« Supprimer pour tous » le retire aussi chez votre interlocuteur (il verra « Message supprimé »)."
              : "Il disparaîtra seulement de votre écran."}
          </p>
          <div className="msg-delete-actions">
            {m.can_delete && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  run(() => api.deleteMessage(viewer, conv.id, m.id, "everyone", orderId), "Message supprimé pour tous.").then(
                    () => setDialog(null),
                  )
                }
              >
                Supprimer pour tous
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() =>
                run(() => api.deleteMessage(viewer, conv.id, m.id, "me", orderId), "Message supprimé de votre écran.").then(
                  () => setDialog(null),
                )
              }
            >
              Supprimer pour moi
            </button>
            <button type="button" className="btn" onClick={() => setDialog(null)}>
              Annuler
            </button>
          </div>
        </Modal>
      )}
      {dialog === "forward" && (
        <ForwardDialog
          m={m}
          fromId={conv.id}
          onClose={() => setDialog(null)}
          onDone={(n) => {
            setDialog(null);
            toast.push(n > 1 ? `Message transféré à ${n} clients.` : "Message transféré.", "success");
          }}
        />
      )}
    </div>
  );
}

function ReportDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (reason: MessageReportReason, comment: string) => Promise<void>;
}) {
  const [reason, setReason] = useState<MessageReportReason | null>(null);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  return (
    <Modal
      title="Signaler ce message"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!reason || sending}
            onClick={async () => {
              setSending(true);
              await onSubmit(reason!, comment.trim());
              setSending(false);
            }}
          >
            {sending ? "Envoi…" : "Signaler"}
          </button>
        </>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        L&apos;équipe Kickas examine chaque signalement. Votre interlocuteur n&apos;est pas prévenu.
      </p>
      <div className="msg-report-reasons" role="radiogroup" aria-label="Motif">
        {REPORT_REASONS.map((r) => (
          <label key={r.value} className={"msg-report-reason" + (reason === r.value ? " is-on" : "")}>
            <input type="radio" name="reason" checked={reason === r.value} onChange={() => setReason(r.value)} />
            {r.label}
          </label>
        ))}
      </div>
      <textarea
        className="input"
        rows={3}
        maxLength={500}
        placeholder="Précisions (facultatif)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        style={{ marginTop: 10, width: "100%" }}
      />
    </Modal>
  );
}

/** Équipe : choisir jusqu'à 5 discussions client où transférer le message. */
function ForwardDialog({
  m,
  fromId,
  onClose,
  onDone,
}: {
  m: ConversationMessage;
  fromId: string;
  onClose: () => void;
  onDone: (n: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [list, setList] = useState<ConversationSummary[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .listConversations({ search: search.trim() || undefined, limit: 20 })
        .then((p) => setList(p.items.filter((c) => c.id !== fromId)))
        .catch(() => setError("Liste des discussions indisponible."));
    }, 250);
    return () => clearTimeout(t);
  }, [search, fromId]);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 5 ? p : [...p, id]));

  return (
    <Modal
      title="Transférer le message"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!picked.length || sending}
            onClick={async () => {
              setSending(true);
              setError(null);
              try {
                const r = await api.forwardMessage(fromId, m.id, picked);
                onDone(r.forwarded);
              } catch (e) {
                setError(e instanceof ApiError ? e.detail : "Transfert impossible.");
              } finally {
                setSending(false);
              }
            }}
          >
            {sending ? "Envoi…" : picked.length > 1 ? `Transférer à ${picked.length} clients` : "Transférer"}
          </button>
        </>
      }
    >
      <div className="msg-forward-preview">{quoteText(m)}</div>
      <input
        className="input"
        placeholder="Rechercher un client ou une commande…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: "100%" }}
        autoFocus
      />
      <div className="msg-forward-list">
        {list.map((c) => (
          <label key={c.id} className={"msg-forward-row" + (picked.includes(c.id) ? " is-on" : "")}>
            <input
              type="checkbox"
              checked={picked.includes(c.id)}
              onChange={() => toggle(c.id)}
              disabled={!picked.includes(c.id) && picked.length >= 5}
            />
            <span>{c.client.name}</span>
          </label>
        ))}
        {list.length === 0 && <div className="muted">Aucune discussion.</div>}
      </div>
      <div className="muted" style={{ fontSize: 12 }}>5 discussions au plus. Le client verra « Transféré ».</div>
      {error && <ErrorBox message={error} />}
    </Modal>
  );
}
