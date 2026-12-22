"use client";

import { useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import type { ShopOrderAdmin } from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";

const VAT = 0.18;

/** Prix vu par le client : TTC (TVA arrondie au FCFA) si la commande est soumise à la TVA. */
function clientPrice(ht: number, vat: boolean): number {
  return vat ? ht + Math.round(ht * VAT) : ht;
}

/** Remise négociée avec le client : nouveaux prix par ligne → nouvelle facture. */
export function DiscountDialog({
  order,
  onClose,
  onDone,
}: {
  order: ShopOrderAdmin;
  onClose: () => void;
  onDone: (o: ShopOrderAdmin) => void;
}) {
  const toast = useToast();
  const vat = order.vat_applicable;
  // Prix catalogue (avant toute remise) et prix actuellement accordé, tels que vus par le client.
  const rows = useMemo(
    () =>
      order.lines.map((l) => ({
        line: l,
        list: clientPrice(Number(l.list_unit_price ?? l.unit_price), vat),
        current: clientPrice(Number(l.unit_price), vat),
        purchase: l.purchase_price != null ? clientPrice(Number(l.purchase_price), vat) : null,
      })),
    [order, vat],
  );
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.line.id, String(r.current)])),
  );
  const [percent, setPercent] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyPercent(value: string) {
    setPercent(value);
    const p = Number(value.replace(",", "."));
    if (!value || !Number.isFinite(p) || p < 0 || p >= 100) return;
    setPrices(Object.fromEntries(rows.map((r) => [r.line.id, String(Math.round(r.list * (1 - p / 100)))])));
  }

  const listTotal = rows.reduce((s, r) => s + r.list * r.line.quantity, 0);
  const newTotal = rows.reduce((s, r) => s + (Number(prices[r.line.id]) || 0) * r.line.quantity, 0);
  const invalid = rows.find((r) => {
    const v = Number(prices[r.line.id]);
    return !Number.isFinite(v) || v <= 0 || v > r.list;
  });
  const changed = rows.some((r) => Number(prices[r.line.id]) !== r.current);
  const nextNumber = `${order.invoice_number.replace(/-R\d+$/, "")}-R${order.invoice_revision + 1}`;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const updated = await api.discountShopOrder(order.id, {
        lines: rows.map((r) => ({ line_id: r.line.id, unit_price: String(Number(prices[r.line.id])) })),
        message: message.trim() || null,
      });
      toast.push(`Facture ${updated.invoice_number} envoyée au client.`, "success");
      onDone(updated);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Remise impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Accorder une remise — ${order.order_number}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !!invalid || !changed}>
            {busy ? "…" : `Générer la facture ${nextNumber}`}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        Saisissez les prix convenus avec le client. Une nouvelle facture (<strong className="mono">{nextNumber}</strong>)
        remplace la facture actuelle ; le client est prévenu dans la discussion de la commande.
      </p>

      <div className="field disc-percent">
        <label htmlFor="disc-pct">Remise sur toute la commande</label>
        <div className="row-flex" style={{ gap: 6 }}>
          <input
            id="disc-pct"
            className="input num"
            inputMode="decimal"
            placeholder="ex. 10"
            value={percent}
            onChange={(e) => applyPercent(e.target.value.replace(/[^\d.,]/g, ""))}
          />
          <span>% sur le prix catalogue</span>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pièce</th>
              <th className="num">Qté</th>
              <th className="num">Prix catalogue{vat ? " TTC" : ""}</th>
              <th className="num">Prix accordé{vat ? " TTC" : ""}</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const v = Number(prices[r.line.id]);
              const bad = !Number.isFinite(v) || v <= 0 || v > r.list;
              const belowCost = !bad && r.purchase != null && v < r.purchase;
              return (
                <tr key={r.line.id}>
                  <td>
                    <span className="mono" style={{ fontSize: 12 }}>{r.line.reference}</span>
                    <div>{r.line.designation}</div>
                  </td>
                  <td className="num">{r.line.quantity}</td>
                  <td className="num">{formatFCFA(r.list)}</td>
                  <td className="num">
                    <input
                      className={"input num disc-price" + (bad ? " is-invalid" : "")}
                      inputMode="numeric"
                      aria-label={`Prix accordé ${r.line.designation}`}
                      value={prices[r.line.id]}
                      onChange={(e) => {
                        setPercent("");
                        setPrices({ ...prices, [r.line.id]: e.target.value.replace(/\D/g, "") });
                      }}
                    />
                    {bad && <div className="disc-hint err">Entre 1 et {formatFCFA(r.list)}</div>}
                    {belowCost && <div className="disc-hint warn">Sous le prix d&apos;achat ({formatFCFA(r.purchase!)})</div>}
                    {!bad && v < r.list && (
                      <div className="disc-hint">−{Math.round((1 - v / r.list) * 100)} %</div>
                    )}
                  </td>
                  <td className="num">{formatFCFA((Number.isFinite(v) ? v : 0) * r.line.quantity)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="num">Total catalogue</td>
              <td className="num">{formatFCFA(listTotal)}</td>
            </tr>
            <tr>
              <td colSpan={4} className="num" style={{ fontWeight: 700 }}>Nouveau total{vat ? " TTC" : ""}</td>
              <td className="num" style={{ fontWeight: 700 }}>{formatFCFA(newTotal)}</td>
            </tr>
            {listTotal > newTotal && (
              <tr className="ord-discount-row">
                <td colSpan={4} className="num">Remise accordée</td>
                <td className="num">− {formatFCFA(listTotal - newTotal)}</td>
              </tr>
            )}
          </tfoot>
        </table>
      </div>

      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="disc-msg">Message au client (facultatif)</label>
        <textarea
          id="disc-msg"
          className="input"
          rows={2}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="ex. Comme convenu, voici votre facture avec la remise."
        />
      </div>
      {vat && (
        <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
          Prix TTC : la facture recalcule le HT et la TVA (à 1 FCFA près).
        </p>
      )}
    </Modal>
  );
}
