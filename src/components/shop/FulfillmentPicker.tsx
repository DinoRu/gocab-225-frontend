"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { MobileMoneyLogos, OperatorPicker, PaymentLogo } from "@/components/shop/PaymentLogos";
import type { Fulfillment, FulfillmentChoice, PaymentMethod, PickupPoint } from "@/lib/types";
import { directionsUrl } from "@/components/map/PickupMap";

const PickupMap = dynamic(() => import("@/components/map/PickupMap").then((m) => m.PickupMap), {
  ssr: false,
  loading: () => <div className="pmap pmap-loading" style={{ height: 220 }} />,
});

export const MOBILE_MONEY_OPERATORS = ["Wave", "Orange Money"];

/** Règles (identiques au serveur) : espèces au livreur, ou au retrait dans un point qui les accepte. */
export function normalizeChoice(c: FulfillmentChoice, points: PickupPoint[]): FulfillmentChoice {
  if (c.fulfillment === "delivery") return c;
  const point = points.find((p) => p.id === c.pickup_point_id);
  if (!point?.accepts_cash) return { ...c, payment_method: "mobile_money" };
  return c;
}

export function choiceError(c: FulfillmentChoice, points: PickupPoint[]): string | null {
  if (c.payment_method === "mobile_money" && !c.payment_operator) return "Choisissez votre moyen de paiement Mobile Money.";
  if (c.fulfillment === "pickup") {
    const p = points.find((x) => x.id === c.pickup_point_id);
    if (!p) return "Choisissez un point de retrait.";
    if (c.payment_method === "cash" && !p.accepts_cash) return "Ce point n'accepte pas les espèces.";
  }
  return null;
}

/** Charge les points de retrait ouverts. */
export function usePickupPoints(): PickupPoint[] | null {
  const [points, setPoints] = useState<PickupPoint[] | null>(null);
  useEffect(() => {
    api.pickupPoints().then(setPoints).catch(() => setPoints([]));
  }, []);
  return points;
}

/**
 * Choix du mode de remise (livraison / point de retrait, avec carte) et du paiement
 * (Mobile Money, ou espèces au point de retrait).
 * `addressSlot` : bloc de choix d'adresse, affiché pour la livraison.
 */
export function FulfillmentPicker({
  value,
  onChange,
  points,
  addressSlot,
  mapHeight = 220,
}: {
  value: FulfillmentChoice;
  onChange: (v: FulfillmentChoice) => void;
  points: PickupPoint[] | null;
  addressSlot?: ReactNode;
  mapHeight?: number;
}) {
  const list = points ?? [];
  const point = list.find((p) => p.id === value.pickup_point_id) ?? null;
  const set = (patch: Partial<FulfillmentChoice>) => onChange(normalizeChoice({ ...value, ...patch }, list));
  const setMode = (f: Fulfillment) => set({ fulfillment: f });
  const setPay = (m: PaymentMethod) => set({ payment_method: m });
  const delivery = value.fulfillment === "delivery";
  const cashOk = delivery || !!point?.accepts_cash;

  return (
    <div className="ffp">
      <div className="cat-field-label" style={{ margin: 0 }}>Réception de la commande</div>
      <div className="ffp-modes" role="radiogroup" aria-label="Mode de réception">
        <button
          type="button"
          role="radio"
          aria-checked={value.fulfillment === "delivery"}
          className={"ffp-mode" + (value.fulfillment === "delivery" ? " active" : "")}
          onClick={() => setMode("delivery")}
        >
          <TruckIcon />
          <span>Livraison</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={value.fulfillment === "pickup"}
          className={"ffp-mode" + (value.fulfillment === "pickup" ? " active" : "")}
          onClick={() => setMode("pickup")}
          disabled={points !== null && list.length === 0}
          title={points !== null && list.length === 0 ? "Aucun point de retrait ouvert pour le moment" : undefined}
        >
          <PinIcon />
          <span>Point de retrait</span>
        </button>
      </div>

      {value.fulfillment === "delivery" ? (
        addressSlot
      ) : (
        <div className="ffp-pickup">
          {points === null ? (
            <div className="muted" style={{ fontSize: 12.5 }}>Chargement des points de retrait…</div>
          ) : (
            <>
              <PickupMap
                points={list}
                selectedId={value.pickup_point_id}
                onSelect={(p) => set({ pickup_point_id: p.id })}
                height={mapHeight}
              />
              <div className="ffp-points" role="radiogroup" aria-label="Points de retrait">
                {list.map((p) => (
                  <label key={p.id} className={"cart-addr-opt" + (p.id === value.pickup_point_id ? " active" : "")}>
                    <input
                      type="radio"
                      name="pickup-point"
                      checked={p.id === value.pickup_point_id}
                      onChange={() => set({ pickup_point_id: p.id })}
                    />
                    <span>
                      <strong>{p.name}</strong>
                      <span className="muted">
                        {[p.area, p.city].filter(Boolean).join(", ")}
                        {!p.accepts_cash && " · Mobile Money uniquement"}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {point && <PickupPointCard point={point} compact />}
            </>
          )}
        </div>
      )}

      <div className="cat-field-label" style={{ margin: "14px 0 0" }}>Paiement</div>
      <div className="ffp-pay" role="radiogroup" aria-label="Mode de paiement">
        <label className={"cart-addr-opt" + (value.payment_method === "mobile_money" ? " active" : "")}>
          <input
            type="radio"
            name="payment-method"
            checked={value.payment_method === "mobile_money"}
            onChange={() => setPay("mobile_money")}
          />
          <span className="pay-opt">
            <span className="pay-opt-text">
              <strong>Mobile Money</strong>
              <span className="muted" style={{ fontSize: 12 }}>Paiement sécurisé avec votre téléphone</span>
              {value.payment_method !== "mobile_money" && (
                <span style={{ marginTop: 4 }}>
                  <MobileMoneyLogos size={26} />
                </span>
              )}
            </span>
          </span>
        </label>
        {value.payment_method === "mobile_money" && (
          <div className="ffp-operators">
            <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Payer avec :</div>
            <OperatorPicker value={value.payment_operator} onChange={(op) => set({ payment_operator: op })} size={34} />
          </div>
        )}
        <label
          className={"cart-addr-opt" + (value.payment_method === "cash" ? " active" : "") + (cashOk ? "" : " disabled")}
          title={cashOk ? undefined : "Ce point de retrait n'accepte pas les espèces"}
        >
          <input
            type="radio"
            name="payment-method"
            checked={value.payment_method === "cash"}
            disabled={!cashOk}
            onChange={() => setPay("cash")}
          />
          <span className="pay-opt">
            <PaymentLogo brand="cash" size={30} />
            <span className="pay-opt-text">
              <strong>{delivery ? "Espèces à la livraison" : "Espèces au point de retrait"}</strong>
              <span className="muted">
                {delivery
                  ? "Vous payez le livreur à la réception de votre commande."
                  : cashOk
                    ? "Vous payez en récupérant votre commande."
                    : "Ce point de retrait n'accepte pas les espèces."}
              </span>
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}

export function PickupPointCard({ point: p, compact = false }: { point: PickupPoint; compact?: boolean }) {
  return (
    <div className={"ffp-card" + (compact ? " compact" : "")}>
      <div className="ffp-card-name">
        <PinIcon /> {p.name}
      </div>
      <div className="muted">{[p.area, p.city].filter(Boolean).join(", ")}</div>
      {p.address && <div>{p.address}</div>}
      {p.opening_hours && <div>🕒 {p.opening_hours}</div>}
      {p.phone && (
        <div>
          📞 <a href={`tel:${p.phone.replace(/\s/g, "")}`}>{p.phone}</a>
        </div>
      )}
      <a className="btn-link" style={{ padding: 0 }} href={directionsUrl(p)} target="_blank" rel="noopener noreferrer">
        Itinéraire →
      </a>
    </div>
  );
}

function TruckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </svg>
  );
}

export function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}
