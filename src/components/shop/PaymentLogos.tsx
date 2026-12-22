"use client";

import type { PaymentOperator } from "@/lib/types";

/**
 * Logos des moyens de paiement (fichiers dans public/paiements/ : remplaçables par les logos
 * officiels fournis par les opérateurs, sous le même nom).
 */
export const PAYMENT_BRANDS = {
  wave: { name: "Wave", src: "/paiements/wave.png" },
  orange: { name: "Orange Money", src: "/paiements/orange-money.svg" },
  cash: { name: "Espèces", src: "/paiements/especes.svg" },
} as const;

export type PaymentBrand = keyof typeof PAYMENT_BRANDS;
/** Moyens Mobile Money acceptés par Kickas. */
export const MOBILE_MONEY_BRANDS: PaymentBrand[] = ["wave", "orange"];

/** Retrouve le logo d'un opérateur à partir du libellé renvoyé par l'agrégateur (« OM », « WAVECI »…). */
export function brandFromOperator(operator: string | null | undefined): PaymentBrand | null {
  const o = (operator ?? "").toLowerCase();
  if (!o) return null;
  if (o.includes("wave")) return "wave";
  if (o.includes("orange") || o === "om" || o.startsWith("om")) return "orange";
  return null;
}

export function PaymentLogo({ brand, size = 28, title = true }: { brand: PaymentBrand; size?: number; title?: boolean }) {
  const b = PAYMENT_BRANDS[brand];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="pay-logo"
      src={b.src}
      alt={b.name}
      title={title ? b.name : undefined}
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}

/** Rangée de logos des opérateurs Mobile Money acceptés. */
export function MobileMoneyLogos({ size = 28, labels = false }: { size?: number; labels?: boolean }) {
  return (
    <span className={"pay-logos" + (labels ? " with-labels" : "")}>
      {MOBILE_MONEY_BRANDS.map((b) => (
        <span key={b} className="pay-logos-item">
          <PaymentLogo brand={b} size={size} />
          {labels && <span>{PAYMENT_BRANDS[b].name}</span>}
        </span>
      ))}
    </span>
  );
}

/** Choix de l'opérateur Mobile Money : tuiles avec logo (radio). */
export function OperatorPicker({
  value,
  onChange,
  size = 36,
}: {
  value: PaymentOperator | null | undefined;
  onChange: (v: PaymentOperator) => void;
  size?: number;
}) {
  return (
    <div className="op-picker" role="radiogroup" aria-label="Opérateur Mobile Money">
      {(MOBILE_MONEY_BRANDS as PaymentOperator[]).map((b) => (
        <button
          key={b}
          type="button"
          role="radio"
          aria-checked={value === b}
          className={"op-tile" + (value === b ? " active" : "")}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onChange(b);
          }}
        >
          <PaymentLogo brand={b} size={size} title={false} />
          <span>{PAYMENT_BRANDS[b].name}</span>
          {value === b && <span className="op-check" aria-hidden="true">✓</span>}
        </button>
      ))}
    </div>
  );
}
