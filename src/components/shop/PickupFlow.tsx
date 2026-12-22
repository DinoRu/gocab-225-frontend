"use client";

import { useCallback, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import { formatDateTime, parseApiDate } from "@/lib/shop";
import type { ShopOrder, ShopOrderAdmin } from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";
import { QrMatrix, QrScanner, canScanQr, parsePickupScan } from "@/components/shop/PickupQr";

/** Montant réglé en espèces : FCFA entiers, multiple de 5 (même règle que le backend). */
export function cashDue(o: ShopOrder): number {
  const a = Math.round(Number(o.total_ttc));
  return a - (a % 5);
}

function shortDate(iso: string): string {
  return parseApiDate(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

function PointLines({ o }: { o: ShopOrder }) {
  const p = o.pickup_point;
  if (!p) return null;
  return (
    <div className="pk-point">
      <div>
        <strong>{p.name}</strong> — {p.area ? `${p.area}, ` : ""}
        {p.city}
      </div>
      {p.address && <div>{p.address}</div>}
      {p.opening_hours && <div>Horaires : {p.opening_hours}</div>}
      {p.phone && (
        <div>
          Tél. : <a href={`tel:${p.phone.replace(/\s/g, "")}`}>{p.phone}</a>
        </div>
      )}
      <a
        className="btn-link"
        style={{ paddingLeft: 0 }}
        href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`}
        target="_blank"
        rel="noreferrer"
      >
        Itinéraire ↗
      </a>
    </div>
  );
}

/**
 * Côté client : ce qu'il reste à faire selon le parcours.
 *  - retrait prêt : code de retrait, point, montant à régler sur place, date limite ;
 *  - retrait en préparation : ce qui va se passer ;
 *  - Mobile Money non payé : échéance avant annulation automatique.
 */
export function ClientFlowBanner({ o }: { o: ShopOrder }) {
  const pickup = o.fulfillment === "pickup";
  const paid = o.payment_status === "paid";

  if (pickup && o.status === "ready") {
    return (
      <div className="pk-banner">
        <div className="pk-code-box">
          {o.pickup_qr && (
            <QrMatrix modules={o.pickup_qr.modules} size={150} label={`QR code de retrait de la commande ${o.order_number}`} />
          )}
          <div className="pk-code-label">{o.pickup_qr ? "ou le code" : "Code de retrait"}</div>
          <div className="pk-code mono" aria-label={`Code de retrait ${o.pickup_code ?? ""}`}>
            {o.pickup_code ?? "—"}
          </div>
          <div className="pk-code-hint">À montrer au comptoir (écran ou capture)</div>
        </div>
        <div className="pk-body">
          <strong>Votre commande est prête : venez la retirer.</strong>
          <PointLines o={o} />
          {paid ? (
            <div className="pk-pay ok">Déjà payée : rien à régler sur place.</div>
          ) : (
            <div className="pk-pay">
              À régler en espèces au retrait : <strong>{formatFCFA(cashDue(o))}</strong>
            </div>
          )}
          {o.pickup_deadline && (
            <div className="muted" style={{ fontSize: 12.5 }}>
              À retirer avant le {shortDate(o.pickup_deadline)}, sinon la commande sera annulée.
            </div>
          )}
          <div className="muted" style={{ fontSize: 12.5 }}>
            Un proche peut retirer la commande à votre place avec ce QR code ou ce code.
          </div>
        </div>
      </div>
    );
  }

  if (pickup && (o.status === "pending" || o.status === "confirmed" || o.status === "shipped")) {
    return (
      <div className="ship-banner">
        <strong>Retrait au point « {o.pickup_point?.name ?? "de retrait"} ».</strong>{" "}
        {o.status === "pending"
          ? "Le vendeur va confirmer votre commande."
          : "Le vendeur prépare votre commande."}{" "}
        Dès qu&apos;elle est prête, vous recevez ici votre <strong>code de retrait</strong>
        {paid || o.payment_method !== "cash" ? "." : <> ; le paiement de {formatFCFA(cashDue(o))} se fait en espèces sur place.</>}
      </div>
    );
  }

  if (!pickup && !paid && o.payment_method === "cash" && ["pending", "confirmed", "shipped"].includes(o.status)) {
    return (
      <div className="ship-banner">
        <strong>Paiement à la livraison.</strong> Préparez <strong>{formatFCFA(cashDue(o))}</strong> en espèces pour le
        livreur, si possible l&apos;appoint.
      </div>
    );
  }

  if (!paid && o.payment_method === "mobile_money" && o.payment_due_at && (o.status === "pending" || o.status === "confirmed")) {
    return (
      <div className="pk-due">
        <strong>Paiement attendu avant le {formatDateTime(o.payment_due_at)}.</strong>{" "}
        {pickup
          ? "La commande sera mise à disposition une fois payée."
          : "La commande est expédiée dès réception du paiement."}{" "}
        Sans paiement à cette date, elle est annulée automatiquement.
      </div>
    );
  }
  return null;
}

/** Côté vendeur : où en est le retrait / ce qui bloque l'expédition. */
export function AdminFlowPanel({ o, onHandover }: { o: ShopOrderAdmin; onHandover: () => void }) {
  const pickup = o.fulfillment === "pickup";
  const paid = o.payment_status === "paid";
  if (pickup && o.status === "ready") {
    return (
      <div className="pk-admin">
        <div>
          <strong>À remettre au client</strong> au point « {o.pickup_point?.name ?? "—"} »
          {o.ready_at && <> · prête depuis le {formatDateTime(o.ready_at)}</>}.
          <div style={{ marginTop: 4 }}>
            {paid ? (
              "Déjà payée : remise sans encaissement."
            ) : (
              <>
                À encaisser en espèces : <strong>{formatFCFA(cashDue(o))}</strong>
                {o.pickup_deadline && <> · annulée sans retrait le {formatDateTime(o.pickup_deadline)}</>}
              </>
            )}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Le client présente son code de retrait (reçu dans la discussion de la commande).
          </div>
        </div>
        <button className="btn btn-primary" onClick={onHandover}>
          {paid ? "Remettre la commande" : "Remettre et encaisser"}
        </button>
      </div>
    );
  }
  if (!pickup && o.payment_method === "cash" && !paid && (o.status === "confirmed" || o.status === "shipped")) {
    return (
      <div className="pk-due">
        <strong>Paiement à la livraison</strong> : le livreur encaisse <strong>{formatFCFA(cashDue(o))}</strong> en
        espèces.{" "}
        {o.status === "confirmed"
          ? "Vous pouvez expédier la commande sans attendre le paiement."
          : "Au retour du livreur, enregistrez l’encaissement (« Encaisser en espèces ») puis marquez-la livrée."}
      </div>
    );
  }
  if (!pickup && o.status === "confirmed" && !paid) {
    return (
      <div className="pk-due">
        <strong>En attente du paiement Mobile Money</strong> : l&apos;expédition sera possible une fois la commande payée.
        {o.payment_due_at && <> Annulation automatique le {formatDateTime(o.payment_due_at)} sans paiement.</>}
      </div>
    );
  }
  return null;
}

/** Remise au comptoir : contrôle du code de retrait et encaissement des espèces en une seule étape. */
export function HandoverDialog({
  order,
  onClose,
  onDone,
}: {
  order: ShopOrderAdmin;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const paid = order.payment_status === "paid";
  const [code, setCode] = useState("");
  const [cashOk, setCashOk] = useState(paid);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  // Code tapé, ou QR code lu (douchette USB ou caméra) : on garde le code et on vérifie la commande.
  const scan = parsePickupScan(code);
  const clean = scan.code;
  const otherOrder = scan.orderNumber && scan.orderNumber !== order.order_number ? scan.orderNumber : null;
  const onScanned = useCallback((text: string) => {
    setScanning(false);
    setCode(text);
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.handoverShopOrder(order.id, clean, note.trim() || null);
      toast.push(paid ? "Commande remise au client." : "Commande remise et paiement en espèces enregistré.", "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Remise impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Remise au comptoir — ${order.order_number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Retour
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || clean.length < 6 || !cashOk || !!otherOrder}>
            {busy ? "…" : paid ? "Remettre la commande" : `Remettre et encaisser ${formatFCFA(cashDue(order))}`}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        Client : <strong>{order.client.name}</strong>. Scannez son <strong>QR code de retrait</strong> ou demandez-lui son code (6 caractères).
      </p>
      <div className="field">
        <label htmlFor="pk-code">Code de retrait</label>
        <input
          id="pk-code"
          className="input mono pk-code-input"
          value={scan.orderNumber ? clean : code}
          onChange={(e) => setCode(e.target.value)}
          maxLength={80}
          autoFocus
          autoComplete="off"
          placeholder="ex. 4RZU4H"
          onKeyDown={(e) => {
            if (e.key === "Enter" && clean.length >= 6 && cashOk && !busy && !otherOrder) submit();
          }}
        />
        {canScanQr() && !scanning && (
          <button type="button" className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setScanning(true)}>
            Scanner le QR code
          </button>
        )}
      </div>
      {scanning && <QrScanner onResult={onScanned} onCancel={() => setScanning(false)} />}
      {scan.orderNumber && !otherOrder && <div className="pk-pay ok">QR code lu : commande {order.order_number}.</div>}
      {otherOrder && (
        <ErrorBox message={`Ce QR code est celui de la commande ${otherOrder}, pas de ${order.order_number}.`} />
      )}
      {paid ? (
        <div className="pk-pay ok" style={{ marginTop: 10 }}>
          Commande déjà payée : rien à encaisser.
        </div>
      ) : (
        <>
          <label className="checkbox-item pk-cash-check">
            <input type="checkbox" checked={cashOk} onChange={(e) => setCashOk(e.target.checked)} />
            <span>
              J&apos;ai encaissé <strong>{formatFCFA(cashDue(order))}</strong> en espèces
            </span>
          </label>
          <div className="field" style={{ marginTop: 8 }}>
            <label htmlFor="pk-note">Note (facultatif)</label>
            <input
              id="pk-note"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder="ex. monnaie rendue sur 15 000"
            />
          </div>
        </>
      )}
      <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
        La commande passe « retirée », la facture est réglée et le client est invité à donner son avis.
      </p>
    </Modal>
  );
}
