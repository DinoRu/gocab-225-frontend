"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { GUEST_CART_MAX, readGuestCart, writeGuestCart } from "@/lib/guestCart";
import type { Cart, CartLineInput } from "@/lib/types";
import { useToast } from "@/components/ui";

/** Client : panier du compte. Visiteur : panier gardé dans le navigateur. Équipe (aperçu) : pas de panier. */
export type CartMode = "client" | "guest" | "off";

type CartCtx = {
  cart: Cart | null;
  enabled: boolean;
  refresh: () => Promise<void>;
  add: (itemId: string, quantity?: number) => Promise<boolean>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
};

const CartContext = createContext<CartCtx | null>(null);

type CartStore = {
  load: () => Promise<Cart>;
  add: (itemId: string, quantity: number) => Promise<Cart>;
  set: (itemId: string, quantity: number) => Promise<Cart>;
  remove: (itemId: string) => Promise<Cart>;
  clear: () => Promise<Cart>;
};

const accountCart: CartStore = {
  async load() {
    // Vient de se connecter : ce qu'il avait choisi sans compte rejoint son panier.
    const lines = readGuestCart();
    if (!lines.length) return api.getCart();
    try {
      const cart = await api.mergeCart(lines);
      writeGuestCart([]);
      return cart;
    } catch {
      return api.getCart(); // les articles restent dans le navigateur : nouvel essai au prochain chargement
    }
  },
  add: (id, quantity) => api.addToCart(id, quantity),
  set: (id, quantity) => api.setCartQuantity(id, quantity),
  remove: (id) => api.removeFromCart(id),
  async clear() {
    await api.clearCart();
    return api.getCart();
  },
};

/** Prix, stock et totaux viennent toujours du serveur ; le navigateur ne garde que pièces et quantités. */
async function saveGuest(lines: CartLineInput[], changed?: string): Promise<Cart> {
  const cart = await api.previewCart(lines);
  const line = cart.lines.find((l) => l.item_id === changed);
  if (changed && !line) throw new ApiError(404, "Produit introuvable.");
  if (line?.issue) throw new ApiError(422, `${line.issue} Pour plus, écrivez à l'équipe Kickas.`);
  writeGuestCart(cart.lines.map((l) => ({ item_id: l.item_id, quantity: l.quantity })));
  return cart;
}

function setGuest(itemId: string, quantity: number): Promise<Cart> {
  const lines = readGuestCart();
  const at = lines.findIndex((l) => l.item_id === itemId);
  if (at >= 0) lines[at].quantity = quantity;
  else if (lines.length >= GUEST_CART_MAX)
    throw new ApiError(422, "Votre panier est plein : connectez-vous pour ajouter d'autres pièces.");
  else lines.push({ item_id: itemId, quantity });
  return saveGuest(lines, itemId);
}

const guestCart: CartStore = {
  load: () => saveGuest(readGuestCart()),
  add: async (id, quantity) =>
    setGuest(id, quantity + (readGuestCart().find((l) => l.item_id === id)?.quantity ?? 0)),
  set: async (id, quantity) => (quantity > 0 ? setGuest(id, quantity) : guestCart.remove(id)),
  remove: (id) => saveGuest(readGuestCart().filter((l) => l.item_id !== id)),
  clear: () => saveGuest([]),
};

export function CartProvider({ mode, children }: { mode: CartMode; children: ReactNode }) {
  const toast = useToast();
  const [cart, setCart] = useState<Cart | null>(null);
  const store = mode === "client" ? accountCart : mode === "guest" ? guestCart : null;

  const refresh = useCallback(async () => {
    if (!store) return;
    try {
      setCart(await store.load());
    } catch {
      /* panier indisponible : on garde l'état courant */
    }
  }, [store]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const actions = useMemo(() => {
    async function run(change: (s: CartStore) => Promise<Cart>, fallback: string): Promise<boolean> {
      if (!store) return false;
      try {
        setCart(await change(store));
        return true;
      } catch (e) {
        toast.push(e instanceof ApiError ? e.detail : fallback, "error");
        return false;
      }
    }
    return {
      async add(itemId: string, quantity = 1) {
        const ok = await run((s) => s.add(itemId, quantity), "Ajout impossible.");
        if (ok) toast.push("Ajouté au panier.", "success");
        return ok;
      },
      async setQuantity(itemId: string, quantity: number) {
        await run((s) => s.set(itemId, quantity), "Mise à jour impossible.");
      },
      async remove(itemId: string) {
        await run((s) => s.remove(itemId), "Suppression impossible.");
      },
      async clear() {
        await run((s) => s.clear(), "Action impossible.");
      },
    };
  }, [store, toast]);

  return (
    <CartContext.Provider value={{ cart, enabled: store !== null, refresh, ...actions }}>{children}</CartContext.Provider>
  );
}

export function useCart(): CartCtx {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart doit être utilisé dans CartProvider.");
  return ctx;
}
