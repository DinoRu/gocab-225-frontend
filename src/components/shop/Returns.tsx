"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatFCFA } from "@/lib/format";
import { parseApiDate } from "@/lib/shop";
import type { OrderReturn, OrderReturnsInfo, ReturnActionInput, ReturnReason } from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";
import { ConditionBadge, warrantyText } from "@/components/shop/PartCondition";

export const REASONS: { value: ReturnReason; label: string; hint: string }[] = [
  {
    value: "incompatible",
    label: "La pièce ne va pas sur mon véhicule",
    hint: "Garantie de compatibilité : reprise et remboursement intégral si la pièce était annoncée compatible.",
  },
  { value: "defective", label: "Pièce défectueuse", hint: "Ne fonctionne pas ou tombe en panne pendant la garantie." },
  { value: "wrong_item", label: "Ce n'est pas la pièce commandée", hint: "Référence ou modèle différent de la commande." },
  { value: "damaged", label: "Pièce abîmée à la réception", hint: "Choc, casse ou emballage endommagé." },
  { value: "other", label: "Autre raison", hint: "Changement d'avis… Retour à votre charge, pièce non montée." },
];

function shortDate(iso: string | null): string {
  return iso ? parseApiDate(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "—";
}

export function ReturnStatusBadge({ r }: { r: OrderReturn }) {
  return <span className={`ret-status ${r.status}`}>{r.status_label}</span>;
}

/** Fiche d'un retour : motif, pièces, suivi. `actions` : boutons du vendeur. */
export function ReturnCard({ r, admin = false, actions }: { r: OrderReturn; admin?: boolean; actions?: React.ReactNode }) {
  return (
    <div className="ret-card">
      <div className="ret-head">
        <strong className="mono">{r.return_number}</strong>
        <ReturnStatusBadge r={r} />
        {r.guarantee && <span className="ret-guarantee">✓ Garantie</span>}
        {admin && r.order_number && (
          <Link href={`/catalogue/commandes/${r.order_id}`} className="mono muted">
            {r.order_number}
          </Link>
        )}
        {admin && r.client && <span className="muted">· {r.client.name}</span>}
        <span className="muted" style={{ marginLeft: "auto", fontSize: 12 }}>
          {formatDate(r.created_at)}
        </span>
      </div>
      <div>
        <strong>{r.reason_label}</strong>
        {r.vehicle && <span className="muted"> · Véhicule : {r.vehicle}</span>}
      </div>
      <ul className="ret-lines">
        {r.lines.map((l) => (
          <li key={l.order_item_id}>
            {l.quantity} × {l.designation} <span className="mono muted">{l.reference}</span>{" "}
            <ConditionBadge condition={l.condition} hideNew size="sm" />
          </li>
        ))}
      </ul>
      {r.description && <div className="muted">« {r.description} »</div>}
      {r.status === "resolved" && (
        <div className="ret-info ok">
          {r.resolution === "refund"
            ? `Remboursé : ${formatFCFA(r.refund_amount ?? 0)}`
            : "Pièce échangée"}
          {r.resolved_at && ` · le ${formatDate(r.resolved_at)}`}
        </div>
      )}
      {r.status === "approved" && !admin && (
        <div className="ret-info">
          Retour accepté : rapportez la pièce (dans son emballage si possible) à notre comptoir ou remettez-la au livreur.
          {r.guarantee && " Retour sans frais au titre de la garantie."}
        </div>
      )}
      {r.admin_note && (r.status === "rejected" || admin) && (
        <div className="muted" style={{ fontSize: 12.5 }}>
          {r.status === "rejected" ? "Motif du refus" : "Note"} : {r.admin_note}
        </div>
      )}
      {admin && (
        <div className="muted" style={{ fontSize: 12 }}>
          Valeur des pièces : {formatFCFA(r.value_ttc)} TTC{r.restocked && " · remises en stock"}
        </div>
      )}
      {actions && <div className="ret-actions">{actions}</div>}
    </div>
  );
}

/** Côté client, sur la page d'une commande livrée : retours en cours et demande de retour. */
export function ClientReturnsSection({ orderId }: { orderId: string }) {
  const [info, setInfo] = useState<OrderReturnsInfo | null>(null);
  const [open, setOpen] = useState(false);

  const load = () => api.myOrderReturns(orderId).then(setInfo).catch(() => setInfo(null));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  if (!info) return null;
  const e = info.eligibility;
  const guaranteed = e.lines.some((l) => l.compatibility_guarantee);

  return (
    <div className="card card-pad" style={{ marginBottom: 16 }}>
      <div className="row-between" style={{ gap: 8, flexWrap: "wrap" }}>
        <div>
          <div className="cat-field-label" style={{ marginBottom: 2 }}>Retours et garantie</div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            {e.can_return ? (
              <>
                Retour possible jusqu&apos;au <strong>{shortDate(e.deadline)}</strong>
                {guaranteed && " · garantie de compatibilité sur les pièces annoncées compatibles"}
                {e.lines.some((l) => l.warranty_until) && " · pièces défectueuses : pendant toute la garantie"}
              </>
            ) : (
              e.reason
            )}
          </div>
        </div>
        {e.can_return && (
          <button className="btn btn-sm" onClick={() => setOpen(true)}>
            Retourner une pièce
          </button>
        )}
      </div>
      {info.returns.length > 0 && (
        <div style={{ marginTop: 10 }}>
          {info.returns.map((r) => (
            <ReturnCard key={r.id} r={r} />
          ))}
        </div>
      )}
      {open && (
        <ReturnRequestDialog
          orderId={orderId}
          info={info}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function ReturnRequestDialog({
  orderId,
  info,
  onClose,
  onDone,
}: {
  orderId: string;
  info: OrderReturnsInfo;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const lines = info.eligibility.lines.filter((l) => l.returnable_qty > 0);
  const [reason, setReason] = useState<ReturnReason | null>(null);
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(lines.map((l) => [l.order_item_id, lines.length === 1 ? l.returnable_qty : 0])),
  );
  const [vehicle, setVehicle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = lines.filter((l) => (qty[l.order_item_id] ?? 0) > 0);
  const guaranteed =
    reason === "incompatible"
      ? selected.length > 0 && selected.every((l) => l.compatibility_guarantee)
      : reason != null && reason !== "other";
  const needsVehicle = reason === "incompatible";
  const needsText = reason === "defective" || reason === "other";
  const ok = reason && selected.length > 0 && (!needsVehicle || vehicle.trim()) && (!needsText || description.trim());

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.createReturn(orderId, {
        reason,
        lines: selected.map((l) => ({ order_item_id: l.order_item_id, quantity: qty[l.order_item_id] })),
        vehicle: vehicle.trim() || null,
        description: description.trim() || null,
      });
      toast.push(`Demande ${r.return_number} envoyée : le vendeur vous répond dans la discussion.`, "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Envoi impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Retourner une pièce"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !ok}>
            {busy ? "Envoi…" : "Envoyer la demande"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="field">
        <label>Pièce(s) à retourner</label>
        {lines.map((l) => (
          <div key={l.order_item_id} className="ret-line-pick">
            <div>
              <div>
                {l.designation} <ConditionBadge condition={l.condition} hideNew size="sm" />
              </div>
              <div className="muted" style={{ fontSize: 12 }}>
                <span className="mono">{l.reference}</span>
                {l.compatibility_guarantee && " · garantie de compatibilité"}
                {l.warranty_until && ` · ${warrantyText(l.warranty_days)} jusqu'au ${shortDate(l.warranty_until)}`}
              </div>
            </div>
            <select
              className="select"
              style={{ width: 80 }}
              value={qty[l.order_item_id] ?? 0}
              aria-label={`Quantité à retourner : ${l.designation}`}
              onChange={(e) => setQty({ ...qty, [l.order_item_id]: Number(e.target.value) })}
            >
              {Array.from({ length: l.returnable_qty + 1 }, (_, n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label>Motif</label>
        <div className="ret-reasons" role="radiogroup">
          {REASONS.map((r) => (
            <label key={r.value} className={"ret-reason" + (reason === r.value ? " active" : "")}>
              <input type="radio" name="ret-reason" checked={reason === r.value} onChange={() => setReason(r.value)} />
              <span>
                {r.label}
                <small>{r.hint}</small>
              </span>
            </label>
          ))}
        </div>
      </div>
      {needsVehicle && (
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="ret-vehicle">Véhicule (marque, modèle, année, motorisation) *</label>
          <input
            id="ret-vehicle"
            className="input"
            maxLength={160}
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value)}
            placeholder="ex. Toyota Corolla 2016 1.6 essence"
          />
        </div>
      )}
      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="ret-desc">Description {needsText ? "*" : "(facultatif)"}</label>
        <textarea
          id="ret-desc"
          className="input"
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Que se passe-t-il ? Vous pourrez envoyer des photos dans la discussion."
        />
      </div>
      {reason && (
        <div className={"ret-info" + (guaranteed ? " ok" : "")} style={{ marginTop: 12 }}>
          {guaranteed
            ? "Ce retour relève de la garantie : il est sans frais et la pièce vous est remboursée ou échangée après contrôle."
            : reason === "incompatible"
              ? "Pièce sans compatibilité annoncée (universelle) : le retour est étudié au cas par cas."
              : "Retour à votre charge ; la pièce doit être non montée et dans son état d'origine."}
        </div>
      )}
    </Modal>
  );
}

/** Actions du vendeur sur un retour (accepter, refuser, réception, clôture). */
export function ReturnAdminActions({ r, onChanged }: { r: OrderReturn; onChanged: (r: OrderReturn) => void }) {
  const [action, setAction] = useState<ReturnActionInput["action"] | null>(null);
  if (r.status === "rejected" || r.status === "resolved") return null;
  return (
    <>
      {r.status === "requested" && (
        <>
          <button className="btn btn-sm btn-primary" onClick={() => setAction("approve")}>
            Accepter
          </button>
          <button className="btn btn-sm" onClick={() => setAction("reject")}>
            Refuser
          </button>
        </>
      )}
      {r.status === "approved" && (
        <button className="btn btn-sm btn-primary" onClick={() => setAction("receive")}>
          Pièce reçue
        </button>
      )}
      {r.status === "received" && (
        <button className="btn btn-sm btn-primary" onClick={() => setAction("resolve")}>
          Rembourser / échanger
        </button>
      )}
      {action && (
        <ReturnActionDialog
          r={r}
          action={action}
          onClose={() => setAction(null)}
          onDone={(x) => {
            setAction(null);
            onChanged(x);
          }}
        />
      )}
    </>
  );
}

function ReturnActionDialog({
  r,
  action,
  onClose,
  onDone,
}: {
  r: OrderReturn;
  action: ReturnActionInput["action"];
  onClose: () => void;
  onDone: (r: OrderReturn) => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [guarantee, setGuarantee] = useState(r.guarantee);
  const [restock, setRestock] = useState(true);
  const [resolution, setResolution] = useState<"refund" | "exchange">("refund");
  const [amount, setAmount] = useState(String(Math.round(Number(r.value_ttc))));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = {
    approve: "Accepter le retour",
    reject: "Refuser le retour",
    receive: "Réception de la pièce",
    resolve: "Clôturer le retour",
  }[action];

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const out = await api.returnAction(r.id, {
        action,
        note: note.trim() || null,
        guarantee: action === "approve" ? guarantee : undefined,
        restock: action === "receive" ? restock : undefined,
        resolution: action === "resolve" ? resolution : undefined,
        refund_amount: action === "resolve" && resolution === "refund" ? Number(amount) : undefined,
      });
      toast.push("Retour mis à jour, client prévenu.", "success");
      onDone(out);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Action impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`${title} — ${r.return_number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Retour
          </button>
          <button
            className={"btn " + (action === "reject" ? "btn-danger" : "btn-primary")}
            onClick={submit}
            disabled={busy || (action === "reject" && !note.trim())}
          >
            {busy ? "…" : title}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        {r.reason_label}
        {r.vehicle && <> — {r.vehicle}</>} · valeur {formatFCFA(r.value_ttc)} TTC
      </p>
      {action === "approve" && (
        <label className="checkbox-item">
          <input type="checkbox" checked={guarantee} onChange={(e) => setGuarantee(e.target.checked)} />
          <span>Appliquer la garantie (retour sans frais, remboursement intégral)</span>
        </label>
      )}
      {action === "receive" && (
        <label className="checkbox-item">
          <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
          <span>Remettre la pièce en stock (pièce revendable)</span>
        </label>
      )}
      {action === "resolve" && (
        <>
          <div className="row-flex" style={{ gap: 6, marginBottom: 10 }}>
            {(["refund", "exchange"] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={"cr-filter" + (resolution === v ? " active" : "")}
                onClick={() => setResolution(v)}
              >
                {v === "refund" ? "Remboursement" : "Échange"}
              </button>
            ))}
          </div>
          {resolution === "refund" && (
            <div className="field">
              <label htmlFor="ret-amount">Montant remboursé (FCFA TTC)</label>
              <input
                id="ret-amount"
                className="input num"
                type="number"
                min={1}
                max={Math.round(Number(r.value_ttc))}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                Le remboursement se fait par Mobile Money ou en espèces au comptoir.
              </div>
            </div>
          )}
        </>
      )}
      <div className="field" style={{ marginTop: 10 }}>
        <label htmlFor="ret-note">{action === "reject" ? "Motif du refus *" : "Message au client (facultatif)"}</label>
        <input
          id="ret-note"
          className="input"
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={action === "reject" ? "ex. Pièce montée et endommagée, hors garantie" : ""}
        />
      </div>
    </Modal>
  );
}

/** Côté vendeur, page d'une commande : ses retours. */
export function AdminOrderReturns({ orderId }: { orderId: string }) {
  const [list, setList] = useState<OrderReturn[] | null>(null);
  useEffect(() => {
    api.adminOrderReturns(orderId).then(setList).catch(() => setList([]));
  }, [orderId]);
  if (!list || list.length === 0) return null;
  return (
    <div className="card card-pad" style={{ marginTop: 16 }}>
      <div className="cat-field-label" style={{ marginBottom: 8 }}>Retours</div>
      {list.map((r) => (
        <ReturnCard
          key={r.id}
          r={r}
          admin
          actions={<ReturnAdminActions r={r} onChanged={(x) => setList(list.map((y) => (y.id === x.id ? x : y)))} />}
        />
      ))}
    </div>
  );
}
