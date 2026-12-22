"use client";

import Link from "next/link";
import { formatFCFA } from "@/lib/format";
import type { ConditionGrade, PartCondition, PriceTier, ProDiscount } from "@/lib/types";

export const CONDITION_LABELS: Record<PartCondition, string> = {
  new: "Neuf",
  used: "Occasion",
  refurbished: "Reconditionné",
};

export const CONDITION_HINTS: Record<PartCondition, string> = {
  new: "Pièce neuve, jamais montée.",
  used: "Pièce d'occasion récupérée sur un véhicule (casse), contrôlée avant la vente.",
  refurbished: "Pièce d'occasion remise en état et testée (rénovée / échange standard).",
};

export const GRADE_LABELS: Record<ConditionGrade, string> = {
  A: "Très bon état",
  B: "Bon état",
  C: "État d'usage",
};

export const GRADE_HINTS: Record<ConditionGrade, string> = {
  A: "Peu d'usure, aspect proche du neuf, entièrement fonctionnelle.",
  B: "Traces d'usage normales, entièrement fonctionnelle.",
  C: "Usure visible (rayures, chocs légers), fonctionnelle.",
};

export function conditionText(c?: PartCondition | null, g?: ConditionGrade | null): string {
  const cond = CONDITION_LABELS[c ?? "new"];
  return g && c !== "new" ? `${cond} · ${GRADE_LABELS[g]}` : cond;
}

export function warrantyText(days?: number | null): string | null {
  if (!days) return null;
  if (days % 365 === 0) return `Garantie ${days / 365} an${days / 365 > 1 ? "s" : ""}`;
  if (days % 30 === 0) return `Garantie ${days / 30} mois`;
  return `Garantie ${days} jours`;
}

/** Pastille d'état. Neuf : discrète (masquée si `hideNew`) ; occasion / reconditionné : bien visible. */
export function ConditionBadge({
  condition,
  grade,
  hideNew = false,
  size = "md",
}: {
  condition?: PartCondition | null;
  grade?: ConditionGrade | null;
  hideNew?: boolean;
  size?: "sm" | "md";
}) {
  const c = condition ?? "new";
  if (c === "new" && hideNew) return null;
  return (
    <span
      className={`cond-badge cond-${c}${size === "sm" ? " sm" : ""}`}
      title={CONDITION_HINTS[c] + (grade && c !== "new" ? ` ${GRADE_HINTS[grade]}` : "")}
    >
      {CONDITION_LABELS[c]}
      {grade && c !== "new" && <span className="cond-grade">{grade}</span>}
    </span>
  );
}

/** Grille « à la Alibaba » : prix unitaire selon la quantité commandée (comptes pro). */
export function PriceTierTable({
  tiers,
  retailTtc,
  quantity,
}: {
  tiers: PriceTier[];
  retailTtc: string | null;
  quantity?: number;
}) {
  if (!tiers.length) return null;
  const retail = retailTtc != null ? Number(retailTtc) : null;
  const firstMin = tiers[0].min_qty;
  const cols: { label: string; price: number; saving: number | null; active: boolean }[] = [];
  if (retail != null && firstMin > 1) {
    cols.push({
      label: firstMin === 2 ? "1 pièce" : `1 – ${firstMin - 1} pièces`,
      price: retail,
      saving: null,
      active: quantity != null && quantity < firstMin,
    });
  }
  for (const t of tiers) {
    const p = Number(t.price_ttc);
    cols.push({
      label: t.max_qty ? (t.max_qty === t.min_qty ? `${t.min_qty} pièces` : `${t.min_qty} – ${t.max_qty} pièces`) : `≥ ${t.min_qty} pièces`,
      price: p,
      saving: retail ? Math.round((1 - p / retail) * 100) : null,
      active: quantity != null && quantity >= t.min_qty && (t.max_qty == null || quantity <= t.max_qty),
    });
  }
  return (
    <div className="tier-box">
      <div className="tier-head">
        <span className="pro-chip">PRO</span> Prix par quantité <span className="muted">(TTC / pièce)</span>
      </div>
      <div className="tier-grid" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        {cols.map((c) => (
          <div key={c.label} className={"tier-col" + (c.active ? " active" : "")}>
            <div className="tier-price">{formatFCFA(c.price)}</div>
            <div className="tier-qty">{c.label}</div>
            {c.saving != null && c.saving > 0 && <div className="tier-save">−{c.saving} %</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Pastille compacte des cartes : prix pro exact pour les pros, remise maximale (%) pour les autres. */
export function ProTeaser({ fromTtc, maxPct }: { fromTtc?: string | null; maxPct?: number | null }) {
  if (fromTtc) {
    return (
      <div className="pro-from" title="Votre prix pro par quantité">
        <span className="pro-chip sm">PRO</span> dès {formatFCFA(fromTtc)}
      </div>
    );
  }
  if (!maxPct) return null;
  return (
    <div className="pro-from" title="Remise réservée aux garages et flottes (compte pro)">
      <span className="pro-chip sm">PRO</span> jusqu&apos;à <strong className="pro-pct">−{maxPct} %</strong>
    </div>
  );
}

/**
 * Grille pro verrouillée pour les particuliers : seulement les remises en %, jamais les montants
 * (un client qui achète lui-même sa pièce ne doit pas voir le prix payé par son mécanicien).
 */
export function ProDiscountTable({ discounts, canRequest = true }: { discounts: ProDiscount[]; canRequest?: boolean }) {
  if (!discounts.length) return null;
  return (
    <div className="tier-box locked">
      <div className="tier-head">
        <span className="pro-chip">PRO</span> Remises par quantité
        <span className="tier-lock" aria-hidden="true">🔒</span>
      </div>
      <div className="tier-grid" style={{ gridTemplateColumns: `repeat(${discounts.length}, minmax(0, 1fr))` }}>
        {discounts.map((d) => (
          <div key={d.min_qty} className="tier-col">
            <div className="tier-price tier-off">−{d.discount_pct} %</div>
            <div className="tier-qty">
              {d.max_qty ? (d.max_qty === d.min_qty ? `${d.min_qty} pièces` : `${d.min_qty} – ${d.max_qty} pièces`) : `≥ ${d.min_qty} pièces`}
            </div>
          </div>
        ))}
      </div>
      <div className="tier-cta">
        Prix réservés aux garages et flottes
        {canRequest && (
          <>
            {" — "}
            <Link href="/boutique/compte/pro" className="btn-link" style={{ padding: 0 }}>
              ouvrir un compte pro →
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
