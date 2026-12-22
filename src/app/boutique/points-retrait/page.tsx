"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { EmptyState, Loading } from "@/components/ui";
import { PickupPointCard, usePickupPoints } from "@/components/shop/FulfillmentPicker";

const PickupMap = dynamic(() => import("@/components/map/PickupMap").then((m) => m.PickupMap), {
  ssr: false,
  loading: () => <div className="pmap pmap-loading" style={{ height: 480 }} />,
});

/** Carte publique des points de retrait (retrait des commandes et paiement en espèces). */
export default function PickupPointsPage() {
  const points = usePickupPoints();
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Points de retrait</h1>
          <div className="sub">
            Retirez votre commande près de chez vous et payez sur place en espèces, ou par Mobile Money.
          </div>
        </div>
      </div>
      {points === null ? (
        <Loading />
      ) : points.length === 0 ? (
        <div className="card">
          <EmptyState message="Aucun point de retrait pour le moment" hint="Vos commandes vous sont livrées à domicile." />
        </div>
      ) : (
        <div className="pp-layout">
          <div className="card" style={{ padding: 8 }}>
            <PickupMap points={points} selectedId={selected} onSelect={(p) => setSelected(p.id)} height={520} />
          </div>
          <div className="pp-list">
            {points.map((p) => (
              <div
                key={p.id}
                className={"card pp-item" + (p.id === selected ? " active" : "")}
                style={{ padding: 0 }}
                onClick={() => setSelected(p.id)}
              >
                <div style={{ flex: 1 }}>
                  <PickupPointCard point={p} />
                  <div style={{ fontSize: 12, padding: "0 12px 10px" }}>
                    {p.accepts_cash ? "💵 Espèces et Mobile Money acceptés" : "📱 Mobile Money uniquement"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
