"use client";

import { useState } from "react";
import { api, downloadWithAuth } from "@/lib/api";
import { useToast } from "@/components/ui";

/** Télécharge la comparaison de tous les articles, quels que soient la recherche et l'article affichés. */
export function TariffComparisonButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const day = new Date().toLocaleDateString("sv-SE"); // AAAA-MM-JJ
      await downloadWithAuth(
        api.tariffComparisonUrl(),
        `comparaison_tarifs_${day}.xlsx`,
      );
    } catch {
      toast.push("Téléchargement impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      className="btn"
      onClick={download}
      disabled={busy}
      title="Excel : tous les articles, une colonne par fournisseur"
    >
      {busy ? "Préparation…" : "Télécharger la comparaison"}
    </button>
  );
}
