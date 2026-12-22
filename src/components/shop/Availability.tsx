"use client";

import type { ShopProduct } from "@/lib/types";

export function Availability({ p }: { p: Pick<ShopProduct, "stock_quantity" | "orderable" | "price"> }) {
  if (p.price == null) return <span className="shop-avail none">Prix sur demande</span>;
  if (p.stock_quantity <= 0) return <span className="shop-avail pre">Pré-commande</span>;
  return <span className="shop-avail ok">Disponible</span>;
}
