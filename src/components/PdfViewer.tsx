"use client";

import { useCallback, useEffect, useState } from "react";
import { api, fetchBlobWithAuth, saveBlob } from "@/lib/api";

type Doc = { title: string; filename: string; blob: Blob; url: string };

let show: ((doc: Doc) => void) | null = null;

/**
 * Ouvre un PDF protégé dans la visionneuse (consultation sans téléchargement).
 * La promesse est rejetée si le document ne peut pas être récupéré, pour que
 * l'appelant affiche son message d'erreur.
 */
export async function viewPdf(url: string, filename: string, title?: string): Promise<void> {
  const blob = await fetchBlobWithAuth(url);
  const pdf = blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
  const doc: Doc = { title: title ?? filename.replace(/\.pdf$/i, ""), filename, blob: pdf, url: URL.createObjectURL(pdf) };
  if (show) show(doc);
  else saveBlob(pdf, filename); // visionneuse absente : on retombe sur le téléchargement
}

/** Visionneuse globale, montée une seule fois dans le layout racine. */
export function PdfViewerHost() {
  const [doc, setDoc] = useState<Doc | null>(null);

  useEffect(() => {
    show = (d) =>
      setDoc((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return d;
      });
    return () => {
      show = null;
    };
  }, []);

  const close = useCallback(() => {
    setDoc((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [doc, close]);

  if (!doc) return null;

  return (
    <div className="pdfv-backdrop" onMouseDown={close}>
      <div className="pdfv" role="dialog" aria-modal="true" aria-label={doc.title} onMouseDown={(e) => e.stopPropagation()}>
        <div className="pdfv-head">
          <h2 title={doc.title}>{doc.title}</h2>
          <div className="pdfv-actions">
            <a className="btn btn-sm" href={doc.url} target="_blank" rel="noopener noreferrer">
              Ouvrir dans un onglet
            </a>
            <button className="btn btn-sm btn-primary" onClick={() => saveBlob(doc.blob, doc.filename)}>
              ⬇ Télécharger
            </button>
            <button className="modal-close" onClick={close} aria-label="Fermer">
              ×
            </button>
          </div>
        </div>
        <iframe className="pdfv-frame" src={`${doc.url}#navpanes=0&view=FitH`} title={doc.title} />
      </div>
    </div>
  );
}

/** Affiche la facture en vigueur d'une commande boutique (côté client ou admin). */
export function viewOrderInvoice(
  orderId: string,
  invoiceNumber: string,
  side: "client" | "admin",
  title?: string,
): Promise<void> {
  const url = side === "admin" ? api.shopOrderInvoiceUrl(orderId) : api.myOrderInvoiceUrl(orderId);
  return viewPdf(url, `${invoiceNumber}.pdf`, title ?? `Facture ${invoiceNumber}`);
}
