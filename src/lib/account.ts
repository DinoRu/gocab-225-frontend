import type { ClientVehicle } from "@/lib/types";

export const VEHICLES_CHANGED = "gocab:vehicles-changed";
export const PROFILE_CHANGED = "gocab:profile-changed";

export function notify(event: string) {
  window.dispatchEvent(new Event(event));
}

/** « BESTUNE B70 2021 » */
export function vehicleLabel(v: Pick<ClientVehicle, "brand_name" | "model_name" | "year">): string {
  return [v.brand_name, v.model_name, v.year].filter(Boolean).join(" ");
}

/**
 * Lien vers le catalogue filtré sur ce véhicule. Un véhicule saisi librement (hors référentiel)
 * ne peut pas filtrer le catalogue : on oriente vers la messagerie pour demander la pièce.
 */
export function vehicleShopHref(v: ClientVehicle): string {
  if (!v.brand_id || !v.vehicle_model_id) return "/boutique/messages";
  const q = new URLSearchParams({ marque: v.brand_id, modele: v.vehicle_model_id });
  if (v.year) q.set("annee", String(v.year));
  return `/boutique?${q.toString()}`;
}

/** Libellé du bouton associé à vehicleShopHref. */
export function vehicleShopLabel(v: ClientVehicle): string {
  return v.is_custom ? "Demander une pièce au vendeur" : "Voir les pièces compatibles";
}
