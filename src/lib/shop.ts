import type { ShopOrderStatus } from "./types";

export const ORDER_STATUS_LABELS: Record<ShopOrderStatus, string> = {
  offered: "Offre",
  pending: "En attente",
  confirmed: "Confirmée",
  shipped: "Expédiée",
  ready: "Prête au retrait",
  delivered: "Livrée",
  cancelled: "Annulée",
};

type Flow = { fulfillment?: string | null };

/** Libellé tenant compte du parcours : une commande en retrait « livrée » est « retirée ». */
export function orderStatusLabel(status: ShopOrderStatus, fulfillment?: string | null): string {
  if (status === "delivered" && fulfillment === "pickup") return "Retirée";
  return ORDER_STATUS_LABELS[status];
}

export const ORDER_STATUSES: ShopOrderStatus[] = [
  "offered",
  "pending",
  "confirmed",
  "shipped",
  "ready",
  "delivered",
  "cancelled",
];

// Transitions autorisées par le backend (admin).
export const ORDER_TRANSITIONS: Record<ShopOrderStatus, Exclude<ShopOrderStatus, "pending" | "offered">[]> = {
  offered: ["cancelled"], // le vendeur retire son offre
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  ready: [],
  delivered: [],
  cancelled: [],
};

// Retrait au point : prête au retrait, puis remise au comptoir avec le code (pas de « livrée » direct).
export const PICKUP_TRANSITIONS: typeof ORDER_TRANSITIONS = {
  ...ORDER_TRANSITIONS,
  confirmed: ["ready", "cancelled"],
  shipped: ["ready"],
  ready: ["cancelled"],
};

export function orderTransitions(o: { status: ShopOrderStatus } & Flow) {
  return (o.fulfillment === "pickup" ? PICKUP_TRANSITIONS : ORDER_TRANSITIONS)[o.status];
}
export const TRANSITION_LABELS: Record<Exclude<ShopOrderStatus, "pending" | "offered">, string> = {
  confirmed: "Confirmer",
  shipped: "Marquer expédiée",
  ready: "Marquer prête au retrait",
  delivered: "Marquer livrée",
  cancelled: "Annuler la commande",
};

// Étapes du suivi (hors annulation), pour la frise.
export const ORDER_STEPS: ShopOrderStatus[] = ["pending", "confirmed", "shipped", "delivered"];
export const PICKUP_STEPS: ShopOrderStatus[] = ["pending", "confirmed", "ready", "delivered"];

export function formatDelay(days: number | null | undefined): string | null {
  if (days == null) return null;
  if (days === 0) return "Disponible immédiatement";
  return `Livraison sous ${days} jour${days > 1 ? "s" : ""}`;
}

/** Les dates du backend sont en UTC sans fuseau : on les interprète comme telles. */
export function parseApiDate(iso: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z");
}

export function formatDateTime(iso: string): string {
  return parseApiDate(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** « 14:05 », « hier », « lun. », « 12/11/2026 » selon l'ancienneté. */
export function formatShortWhen(iso: string): string {
  const d = parseApiDate(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "hier";
  if (now.getTime() - d.getTime() < 6 * 86400000)
    return d.toLocaleDateString("fr-FR", { weekday: "short" });
  return d.toLocaleDateString("fr-FR");
}

export const PAYMENT_STATUS_LABELS: Record<import("./types").OrderPaymentStatus, string> = {
  unpaid: "Non payée",
  pending: "Paiement en cours",
  paid: "Payée",
  refunded: "Remboursée",
};

export const PAYMENT_METHOD_LABELS: Record<import("./types").PaymentMethod, string> = {
  mobile_money: "Mobile Money",
  cash: "Espèces au point de retrait",
};

/** Statut d'une commande qui peut encore être payée. */
export function isPayable(status: import("./types").ShopOrderStatus): boolean {
  return (
    status === "pending" || status === "confirmed" || status === "shipped" || status === "ready" || status === "delivered"
  );
}
