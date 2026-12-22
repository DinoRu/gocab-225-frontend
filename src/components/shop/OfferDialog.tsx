"use client";

import { useEffect, useState } from "react";
import { api, apiAssetUrl, ApiError } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import type { ConversationDetail, ShopProduct } from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";

type Line = {
  id: string;
  reference: string;
  designation: string;
  thumbnail_url: string | null;
  list: number; // prix catalogue TTC
  stock: number | null;
  quantity: string;
  price: string; // prix accordé TTC
};

function toLine(p: ShopProduct): Line | null {
  if (p.price_ttc == null) return null;
  const list = Math.round(Number(p.price_ttc));
  return {
    id: p.id,
    reference: p.reference,
    designation: p.designation,
    thumbnail_url: p.thumbnail_url,
    list,
    stock: p.stock_quantity,
    quantity: "1",
    price: String(list),
  };
}

/**
 * Offre de prix depuis une discussion générale : le vendeur choisit les pièces et les prix
 * négociés ; le client reçoit l'offre (avec sa facture) et l'accepte ou la refuse.
 */
export function OfferDialog({
  conv,
  onClose,
  onDone,
}: {
  conv: ConversationDetail;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [lines, setLines] = useState<Line[]>([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<ShopProduct[] | null>(null);
  const [percent, setPercent] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Préremplit avec les pièces évoquées dans la discussion (la plus récente en premier).
  useEffect(() => {
    const ids: string[] = [];
    for (const m of [...conv.messages].reverse()) {
      if (m.item && !ids.includes(m.item.id)) ids.push(m.item.id);
    }
    if (ids.length === 0) return;
    let alive = true;
    Promise.all(ids.slice(0, 5).map((id) => api.shopProduct(id).catch(() => null))).then((ps) => {
      if (!alive) return;
      setLines((prev) => {
        const seeded = ps.map((p) => (p ? toLine(p) : null)).filter((l): l is Line => !!l);
        return [...prev, ...seeded.filter((l) => !prev.some((x) => x.id === l.id))];
      });
    });
    return () => {
      alive = false;
    };
  }, [conv]);

  // Recherche de pièces (référence ou désignation).
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    let alive = true;
    const t = setTimeout(() => {
      api
        .shopProducts({ search: q, limit: 8 })
        .then((page) => alive && setResults(page.items))
        .catch(() => alive && setResults([]));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [search]);

  function add(p: ShopProduct) {
    const l = toLine(p);
    if (!l || lines.some((x) => x.id === l.id)) return;
    const pct = Number(percent.replace(",", "."));
    if (percent && Number.isFinite(pct) && pct > 0 && pct < 100) l.price = String(Math.round(l.list * (1 - pct / 100)));
    setLines([...lines, l]);
    setSearch("");
    setResults(null);
  }

  function update(id: string, patch: Partial<Line>) {
    setLines(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function applyPercent(value: string) {
    setPercent(value);
    const p = Number(value.replace(",", "."));
    if (!value || !Number.isFinite(p) || p < 0 || p >= 100) return;
    setLines(lines.map((l) => ({ ...l, price: String(Math.round(l.list * (1 - p / 100))) })));
  }

  const check = (l: Line) => {
    const v = Number(l.price);
    const q = Number(l.quantity);
    return {
      v,
      q,
      badPrice: !Number.isFinite(v) || v <= 0 || v > l.list,
      badQty: !Number.isInteger(q) || q <= 0,
      overStock: l.stock != null && q > l.stock,
    };
  };
  const listTotal = lines.reduce((s, l) => s + l.list * (Number(l.quantity) || 0), 0);
  const total = lines.reduce((s, l) => s + (Number(l.price) || 0) * (Number(l.quantity) || 0), 0);
  const invalid = lines.length === 0 || lines.some((l) => {
    const c = check(l);
    return c.badPrice || c.badQty || c.overStock;
  });

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const o = await api.createOffer({
        conversation_id: conv.id,
        lines: lines.map((l) => ({ item_id: l.id, quantity: Number(l.quantity), unit_price: String(Number(l.price)) })),
        message: message.trim() || null,
      });
      toast.push(`Offre ${o.invoice_number} envoyée au client.`, "success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Offre impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Faire une offre — ${conv.client.name}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || invalid}>
            {busy ? "…" : "Envoyer l'offre"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        Proposez des prix négociés : le client reçoit l&apos;offre et sa facture dans cette discussion, puis
        l&apos;accepte (elle devient une commande) ou la refuse. Le stock n&apos;est réservé qu&apos;à l&apos;acceptation.
      </p>

      <div className="offer-search">
        <input
          className="input"
          type="search"
          placeholder="Ajouter une pièce : référence ou désignation…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Rechercher une pièce à ajouter"
        />
        {results && (
          <ul className="offer-results">
            {results.length === 0 && <li className="muted offer-empty">Aucune pièce trouvée.</li>}
            {results.map((p) => {
              const taken = lines.some((l) => l.id === p.id);
              const noPrice = p.price_ttc == null;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => add(p)} disabled={taken || noPrice}>
                    {p.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={apiAssetUrl(p.thumbnail_url)} alt="" />
                    ) : (
                      <span className="offer-noimg" />
                    )}
                    <span className="offer-res-text">
                      <span className="mono">{p.reference}</span> {p.designation}
                      <span className="muted">
                        {noPrice ? " · sans prix" : ` · ${formatFCFA(Number(p.price_ttc))}`} · stock {p.stock_quantity}
                      </span>
                    </span>
                    <span className="offer-res-add">{taken ? "Ajoutée" : "Ajouter"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {lines.length > 0 && (
        <>
          <div className="field disc-percent">
            <label htmlFor="offer-pct">Remise sur toute l&apos;offre</label>
            <div className="row-flex" style={{ gap: 6 }}>
              <input
                id="offer-pct"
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
                  <th className="num">Prix catalogue TTC</th>
                  <th className="num">Prix accordé TTC</th>
                  <th className="num">Total</th>
                  <th aria-label="Retirer" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const c = check(l);
                  return (
                    <tr key={l.id}>
                      <td>
                        <span className="mono" style={{ fontSize: 12 }}>{l.reference}</span>
                        <div>{l.designation}</div>
                      </td>
                      <td className="num">
                        <input
                          className={"input num offer-qty" + (c.badQty || c.overStock ? " is-invalid" : "")}
                          inputMode="numeric"
                          aria-label={`Quantité ${l.designation}`}
                          value={l.quantity}
                          onChange={(e) => update(l.id, { quantity: e.target.value.replace(/\D/g, "") })}
                        />
                        {c.overStock && <div className="disc-hint err">Stock : {l.stock}</div>}
                      </td>
                      <td className="num">{formatFCFA(l.list)}</td>
                      <td className="num">
                        <input
                          className={"input num disc-price" + (c.badPrice ? " is-invalid" : "")}
                          inputMode="numeric"
                          aria-label={`Prix accordé ${l.designation}`}
                          value={l.price}
                          onChange={(e) => {
                            setPercent("");
                            update(l.id, { price: e.target.value.replace(/\D/g, "") });
                          }}
                        />
                        {c.badPrice && <div className="disc-hint err">Entre 1 et {formatFCFA(l.list)}</div>}
                        {!c.badPrice && c.v < l.list && (
                          <div className="disc-hint">−{Math.round((1 - c.v / l.list) * 100)} %</div>
                        )}
                      </td>
                      <td className="num">{formatFCFA((c.badPrice ? 0 : c.v) * (c.badQty ? 0 : c.q))}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setLines(lines.filter((x) => x.id !== l.id))}
                          aria-label={`Retirer ${l.designation}`}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="num">Total catalogue</td>
                  <td className="num">{formatFCFA(listTotal)}</td>
                  <td />
                </tr>
                <tr>
                  <td colSpan={4} className="num" style={{ fontWeight: 700 }}>Total de l&apos;offre TTC</td>
                  <td className="num" style={{ fontWeight: 700 }}>{formatFCFA(total)}</td>
                  <td />
                </tr>
                {listTotal > total && (
                  <tr className="ord-discount-row">
                    <td colSpan={4} className="num">Remise accordée</td>
                    <td className="num">− {formatFCFA(listTotal - total)}</td>
                    <td />
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
        </>
      )}
      {lines.length === 0 && (
        <p className="muted offer-empty-lines">Ajoutez au moins une pièce à l&apos;offre.</p>
      )}

      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="offer-msg">Message au client (facultatif)</label>
        <textarea
          id="offer-msg"
          className="input"
          rows={2}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="ex. Comme convenu, voici notre meilleur prix."
        />
      </div>
      <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
        Prix TTC : la facture recalcule le HT et la TVA (à 1 FCFA près).
      </p>
    </Modal>
  );
}
