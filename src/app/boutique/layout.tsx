import type { Metadata } from "next";
import { BoutiqueGate } from "@/components/shop/BoutiqueGate";

export const metadata: Metadata = {
  title: "Kickas — Pièces auto en Côte d'Ivoire",
  description: "Pièces auto neuves et d'occasion, compatibles avec votre véhicule, livrées ou en point de retrait en Côte d'Ivoire.",
};

export default function BoutiqueLayout({ children }: { children: React.ReactNode }) {
  return <BoutiqueGate>{children}</BoutiqueGate>;
}
