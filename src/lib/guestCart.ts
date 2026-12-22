/** Panier d'un visiteur sans compte : gardé dans ce navigateur, il rejoint celui du compte à la connexion. */
import type { CartLineInput } from "./types";

const KEY = "gocab_guest_cart";
export const GUEST_CART_MAX = 100;

export function readGuestCart(): CartLineInput[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l) => typeof l?.item_id === "string" && Number.isInteger(l?.quantity) && l.quantity > 0)
      .map((l) => ({ item_id: l.item_id, quantity: l.quantity }));
  } catch {
    return [];
  }
}

export function writeGuestCart(lines: CartLineInput[]) {
  if (lines.length) localStorage.setItem(KEY, JSON.stringify(lines));
  else localStorage.removeItem(KEY);
}
