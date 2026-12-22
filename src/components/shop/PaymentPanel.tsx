"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { brandFromOperator, OperatorPicker, PAYMENT_BRANDS, PaymentLogo } from "@/components/shop/PaymentLogos";
import { formatFCFA } from "@/lib/format";
import {
  formatDateTime,
  isPayable,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/shop";
import type {
  ClientAddress,
  FulfillmentChoice,
  OrderPaymentStatus,
  PaymentOperator,
  ShopOrder,
  ShopOrderAdmin,
} from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";
import { choiceError, FulfillmentPicker, usePickupPoints } from "./FulfillmentPicker";

export function PaymentBadge({ status }: { status: OrderPaymentStatus }) {
  return <span className={`pay-badge pay-${status}`}>{PAYMENT_STATUS_LABELS[status]}</span>;
}

const PAY_STATUS: Record<string, string> = {
  pending: "en attente",
  accepted: "réussi",
  refused: "refusé",
  cancelled: "abandonné",
};

function HistoryLogo({ provider, operator }: { provider: string; operator: string | null }) {
  const brand = provider === "cash" ? "cash" : brandFromOperator(operator);
  return brand ? (
    <span style={{ marginRight: 6 }}>
      <PaymentLogo brand={brand} size={18} />
    </span>
  ) : null;
}

function providerLabel(p: string, operator: string | null): string {
  if (p === "cash") return "Espèces";
  if (p === "simulation") return "Mobile Money (simulation)";
  return operator ? `Mobile Money · ${operator}` : "Mobile Money";
}

/**
 * Bloc « Paiement » d'une commande.
 * Client : payer par Mobile Money (redirection vers l'agrégateur), vérifier un paiement en cours,
 * changer le mode de réception. Vendeur : encaisser en espèces, vérifier auprès de l'agrégateur.
 */
export function PaymentPanel({
  order: o,
  viewer,
  onChanged,
}: {
  order: ShopOrder | ShopOrderAdmin;
  viewer: "client" | "admin";
  onChanged: (o: ShopOrder) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<null | "pay" | "refresh" | "cash">(null);
  const [error, setError] = useState<string | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [operator, setOperator] = useState<PaymentOperator | null>(o.payment_operator ?? null);
  const payable = isPayable(o.status) && o.payment_status !== "paid" && o.payment_status !== "refunded";
  const isCash = o.payment_method === "cash";
  const canChange =
    viewer === "client" && o.status === "pending" && o.payment_status === "unpaid";

  async function pay() {
    if (!operator) {
      setError("Choisissez votre moyen de paiement.");
      return;
    }
    setBusy("pay");
    setError(null);
    try {
      const r = await api.payOrder(o.id, operator);
      window.location.href = r.payment_url;
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Le paiement n'a pas pu démarrer.");
      setBusy(null);
    }
  }

  async function refresh() {
    setBusy("refresh");
    setError(null);
    try {
      const u = viewer === "admin" ? await api.refreshShopOrderPayment(o.id) : await api.refreshMyPayment(o.id);
      onChanged(u);
      toast.push(
        u.payment_status === "paid" ? "Paiement confirmé." : "Paiement toujours en attente de confirmation.",
        u.payment_status === "paid" ? "success" : "info",
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Vérification impossible.");
    } finally {
      setBusy(null);
    }
  }

  const history = o.payments.filter((p) => viewer === "admin" || p.status !== "cancelled");
  // Opérateur du paiement réussi (logo affiché à côté du mode de paiement).
  const paidBrand = brandFromOperator(o.payments.find((p) => p.status === "accepted")?.operator);

  return (
    <div className="pay-box">
      <div className="pay-box-head">
        <div className="cat-section-title" style={{ margin: 0 }}>
          Paiement
        </div>
        <PaymentBadge status={o.payment_status} />
      </div>
      {error && <ErrorBox message={error} />}

      <div className="row-flex" style={{ gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        <span className="pay-box-amount">{formatFCFA(o.paid_amount ?? o.total_ttc)}</span>
        <span className="muted pay-method-line">
          {o.payment_method === "cash" ? (
            <PaymentLogo brand="cash" size={20} />
          ) : o.payment_method === "mobile_money" && (paidBrand ?? o.payment_operator) ? (
            <PaymentLogo brand={(paidBrand ?? o.payment_operator)!} size={20} />
          ) : null}
          {o.payment_method ? PAYMENT_METHOD_LABELS[o.payment_method] : "Mode de paiement à choisir"}
          {o.payment_method === "mobile_money" && o.payment_operator && ` · ${PAYMENT_BRANDS[o.payment_operator].name}`}
          {o.paid_at && ` · payée le ${formatDateTime(o.paid_at)}`}
        </span>
      </div>

      {o.status === "cancelled" && o.payment_status === "paid" && viewer === "admin" && (
        <div className="cart-issue">Commande annulée alors qu&apos;elle est payée : remboursez le client.</div>
      )}

      {viewer === "client" && payable && (
        <>
          {o.payment_status === "pending" ? (
            <div className="muted" style={{ fontSize: 13 }}>
              Paiement Mobile Money en cours de confirmation. S&apos;il a abouti, il sera validé automatiquement.
            </div>
          ) : isCash && o.pickup_point ? (
            <div className="muted" style={{ fontSize: 13 }}>
              À régler en espèces au retrait, au point « {o.pickup_point.name} ».
            </div>
          ) : null}
          {o.payment_status !== "pending" && (
            <div>
              <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
                {isCash ? "Ou payez dès maintenant avec :" : "Payer avec :"}
              </div>
              <OperatorPicker value={operator} onChange={setOperator} size={34} />
            </div>
          )}
          <div className="row-flex" style={{ gap: 8, flexWrap: "wrap" }}>
            {o.payment_status === "pending" && (
              <button className="btn" onClick={refresh} disabled={!!busy}>
                {busy === "refresh" ? "Vérification…" : "Vérifier le paiement"}
              </button>
            )}
            <button className={"btn" + (isCash ? "" : " btn-primary")} onClick={pay} disabled={!!busy || (!operator && o.payment_status !== "pending")}>
              {busy === "pay"
                ? "Redirection…"
                : o.payment_status === "pending"
                  ? "Relancer le paiement"
                  : isCash
                    ? `Payer plutôt${operator ? ` avec ${PAYMENT_BRANDS[operator].name}` : " par Mobile Money"}`
                    : `Payer ${formatFCFA(o.total_ttc)}${operator ? ` avec ${PAYMENT_BRANDS[operator].name}` : ""}`}
            </button>
            {canChange && (
              <button className="btn" onClick={() => setChanging(true)} disabled={!!busy}>
                Modifier réception / paiement
              </button>
            )}
          </div>

        </>
      )}

      {viewer === "admin" && payable && (
        <div className="row-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className={"btn" + (isCash ? " btn-primary" : "")} onClick={() => setCashOpen(true)} disabled={!!busy}>
            Encaisser en espèces
          </button>
          {o.payment_status === "pending" && (
            <button className="btn" onClick={refresh} disabled={!!busy}>
              {busy === "refresh" ? "Vérification…" : "Vérifier auprès de l'agrégateur"}
            </button>
          )}
        </div>
      )}

      {history.length > 0 && (
        <ul className="pay-history">
          {history.map((p) => (
            <li key={p.id}>
              <span>
                <HistoryLogo provider={p.provider} operator={p.operator} />
                {providerLabel(p.provider, p.operator)} · {formatFCFA(p.amount)} ·{" "}
                <strong>{PAY_STATUS[p.status] ?? p.status}</strong>
                {viewer === "admin" && (
                  <span className="muted mono" style={{ fontSize: 11 }}> {p.transaction_id}</span>
                )}
                {viewer === "admin" && p.message && <div className="muted">{p.message}</div>}
              </span>
              <span className="muted">{formatDateTime(p.updated_at)}</span>
            </li>
          ))}
        </ul>
      )}

      {cashOpen && (
        <CashDialog
          order={o}
          onClose={() => setCashOpen(false)}
          onDone={(u) => {
            setCashOpen(false);
            onChanged(u);
          }}
        />
      )}
      {changing && (
        <FulfillmentDialog
          order={o}
          onClose={() => setChanging(false)}
          onDone={(u) => {
            setChanging(false);
            onChanged(u);
          }}
        />
      )}
    </div>
  );
}

function CashDialog({
  order: o,
  onClose,
  onDone,
}: {
  order: ShopOrder;
  onClose: () => void;
  onDone: (o: ShopOrder) => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const u = await api.recordCashPayment(o.id, note.trim() || null);
      toast.push(`Paiement en espèces enregistré pour ${o.order_number}.`, "success");
      onDone(u);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Encaissement impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Encaisser en espèces — ${o.order_number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "…" : `Confirmer la réception de ${formatFCFA(o.total_ttc)}`}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        Confirmez que le client a réglé <strong>{formatFCFA(o.total_ttc)}</strong> en espèces
        {o.pickup_point ? <> au point « {o.pickup_point.name} »</> : null}. La commande passera « Payée ».
      </p>
      <div className="field">
        <label htmlFor="cash-note">Note (facultatif)</label>
        <input
          id="cash-note"
          className="input"
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="ex. Reçu par Awa, reçu n° 0123"
        />
      </div>
    </Modal>
  );
}

/** Client : changer livraison / point de retrait / mode de paiement d'une commande en attente. */
function FulfillmentDialog({
  order: o,
  onClose,
  onDone,
}: {
  order: ShopOrder;
  onClose: () => void;
  onDone: (o: ShopOrder) => void;
}) {
  const toast = useToast();
  const points = usePickupPoints();
  const [addresses, setAddresses] = useState<ClientAddress[] | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [choice, setChoice] = useState<FulfillmentChoice>({
    fulfillment: o.fulfillment,
    pickup_point_id: o.pickup_point?.id ?? null,
    payment_method: o.payment_method ?? "mobile_money",
    payment_operator: o.payment_operator ?? null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .myAddresses()
      .then((l) => {
        setAddresses(l);
        setAddressId((l.find((a) => a.is_default) ?? l[0])?.id ?? null);
      })
      .catch(() => setAddresses([]));
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const u = await api.setOrderFulfillment(o.id, { ...choice, address_id: addressId });
      toast.push("Mode de réception mis à jour.", "success");
      onDone(u);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Modification impossible.");
      setBusy(false);
    }
  }

  const invalid = choiceError(choice, points ?? []);
  return (
    <Modal
      title={`Réception et paiement — ${o.order_number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !!invalid}>
            {busy ? "…" : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <FulfillmentPicker
        value={choice}
        onChange={setChoice}
        points={points}
        mapHeight={260}
        addressSlot={
          !addresses ? (
            <div className="muted" style={{ fontSize: 12.5 }}>Chargement…</div>
          ) : addresses.length === 0 ? (
            <div className="cart-addr-empty">
              Aucune adresse enregistrée : le vendeur vous contactera pour la livraison.
            </div>
          ) : (
            <div className="cart-addr-list">
              {addresses.map((a) => (
                <label key={a.id} className={"cart-addr-opt" + (addressId === a.id ? " active" : "")}>
                  <input type="radio" name="fd-address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <span>
                    <span>
                      <strong>{a.label}</strong> · {a.recipient}
                    </span>
                    <span className="muted">
                      {a.area}, {a.city} · {a.phone}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )
        }
      />
    </Modal>
  );
}
