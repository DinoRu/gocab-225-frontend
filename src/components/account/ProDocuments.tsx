"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { ProAccount, ProDocKind, ProDocument } from "@/lib/types";
import { useToast } from "@/components/ui";

/**
 * Justificatifs d'une demande de compte pro. Fichiers privés : chargés avec le jeton
 * (blob → URL locale), jamais par une URL publique.
 */
export function ProDocThumb({
  doc,
  admin = false,
  size = 96,
  onDelete,
}: {
  doc: ProDocument;
  admin?: boolean;
  size?: number;
  onDelete?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const isPdf = doc.content_type === "application/pdf";

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    api
      .proDocumentBlob(doc.id, admin)
      .then((b) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(b);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc.id, admin]);

  return (
    <div className="prodoc" style={{ width: size }}>
      <button
        type="button"
        className="prodoc-view"
        style={{ width: size, height: size }}
        disabled={!url}
        onClick={() => url && window.open(url, "_blank", "noopener")}
        aria-label={`Ouvrir : ${doc.kind_label}${isPdf ? " (PDF)" : ""}`}
        title="Ouvrir en grand"
      >
        {failed ? (
          <span className="muted">Indisponible</span>
        ) : !url ? (
          <span className="muted">…</span>
        ) : isPdf ? (
          <span className="prodoc-pdf">PDF</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" />
        )}
      </button>
      {onDelete && (
        <button type="button" className="prodoc-del" onClick={onDelete} aria-label={`Retirer ce fichier : ${doc.kind_label}`}>
          ×
        </button>
      )}
    </div>
  );
}

/** Bloc d'envoi d'un type de justificatif (client, avant l'envoi de la demande). */
export function ProDocUploader({
  kind,
  title,
  hint,
  max,
  accept,
  docs,
  onChange,
}: {
  kind: ProDocKind;
  title: string;
  hint: string;
  max: number;
  accept: string;
  docs: ProDocument[];
  onChange: (p: ProAccount) => void;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const mine = docs.filter((d) => d.kind === kind);
  const left = max - mine.length;

  async function upload(files: File[]) {
    if (!files.length) return;
    if (files.length > left) {
      toast.push(`${title} : ${max} fichier${max > 1 ? "s" : ""} au maximum.`, "error");
      return;
    }
    setBusy(true);
    try {
      onChange(await api.addProDocuments(kind, files));
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Envoi impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      onChange(await api.deleteProDocument(id));
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Suppression impossible.", "error");
    }
  }

  return (
    <div className={"prodoc-block" + (mine.length ? " done" : "")}>
      <div className="prodoc-head">
        <span className="prodoc-check" aria-hidden="true">{mine.length ? "✓" : ""}</span>
        <div>
          <strong>{title}</strong>
          <div className="muted" style={{ fontSize: 12.5 }}>{hint}</div>
        </div>
      </div>
      <div className="prodoc-row">
        {mine.map((d) => (
          <ProDocThumb key={d.id} doc={d} onDelete={() => remove(d.id)} />
        ))}
        {left > 0 && (
          <button type="button" className="prodoc-add" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? "Envoi…" : <>＋<span>Ajouter</span></>}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={left > 1}
        hidden
        onChange={(e) => {
          upload(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </div>
  );
}
