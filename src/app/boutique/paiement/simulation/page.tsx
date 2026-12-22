"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import { ErrorBox, Loading } from "@/components/ui";
import { MobileMoneyLogos, PAYMENT_BRANDS, PaymentLogo } from "@/components/shop/PaymentLogos";

type Info = Awaited<ReturnType<typeof api.simulationInfo>>;

/**
 * Page de paiement FACTICE (mode développement du serveur) : remplace la page de l'agrégateur
 * Mobile Money tant qu'aucune clé n'est configurée. N'existe pas en production.
 */
export default function PaymentSimulationPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Simulation />
    </Suspense>
  );
}

function Simulation() {
  const router = useRouter();
  const tx = useSearchParams().get("tx") ?? "";
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .simulationInfo(tx)
      .then(setInfo)
      .catch((e) => setError(e instanceof ApiError ? e.detail : "Paiement introuvable."));
  }, [tx]);

  async function finish(outcome: "success" | "failure" | "cancel") {
    if (!info) return;
    setBusy(true);
    try {
      await api.simulatePayment(tx, outcome);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Action impossible.");
      setBusy(false);
      return;
    }
    // Même parcours qu'un vrai retour de l'agrégateur.
    router.push(`/boutique/commandes/${info.order_id}?paiement=retour`);
  }

  if (error) return <ErrorBox message={error} />;
  if (!info) return <Loading />;

  return (
    <div className="card card-pad pay-sim">
      <div className="pay-sim-note">
        Mode test : aucune somme n&apos;est débitée. En production, le client est redirigé vers la page de paiement
        sécurisée de l&apos;agrégateur Mobile Money.
      </div>
      <div className="muted">Commande {info.order_number}</div>
      <div className="pay-sim-amount">{formatFCFA(info.amount)}</div>
      <div style={{ display: "flex", justifyContent: "center", margin: "6px 0" }}>
        {info.operator ? (
          <span className="pay-logos-item" style={{ fontSize: 13 }}>
            <PaymentLogo brand={info.operator} size={56} />
            <span>Paiement {PAYMENT_BRANDS[info.operator].name}</span>
          </span>
        ) : (
          <MobileMoneyLogos size={44} labels />
        )}
      </div>
      {info.status !== "pending" ? (
        <div className="muted">Ce paiement a déjà été traité.</div>
      ) : (
        <div className="row-flex" style={{ gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <button className="btn btn-primary" disabled={busy} onClick={() => finish("success")}>
            Simuler un paiement réussi
          </button>
          <button className="btn" disabled={busy} onClick={() => finish("failure")}>
            Simuler un échec
          </button>
          <button className="btn" disabled={busy} onClick={() => finish("cancel")}>
            Abandonner
          </button>
        </div>
      )}
    </div>
  );
}
