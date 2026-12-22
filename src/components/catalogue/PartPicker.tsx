"use client";

import { useEffect, useState } from "react";
import { api, apiAssetUrl } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";

/** Durée d'une vidéo choisie sur l'ordinateur ; null si le navigateur ne sait pas la lire. */
export function videoSeconds(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => resolve(null);
    v.src = url;
  });
}

export type Part = { id: string; reference: string; designation: string; thumbnail_url: string | null };

/** Choix d'une pièce publiée du catalogue (statuts et vidéos). */
export function PartPicker({
  value,
  onChange,
  optional,
}: {
  value: Part | null;
  onChange: (p: Part | null) => void;
  optional: boolean;
}) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const found = useAsync(
    () => (term.length < 2 ? Promise.resolve(null) : api.listCatalogue({ search: term, published: true, limit: 5 })),
    [term],
  );

  const row = (p: Part) => (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.thumbnail_url && <img src={apiAssetUrl(p.thumbnail_url)} alt="" />}
      <span>
        <strong>{p.designation}</strong>
        <br />
        <span className="muted mono">{p.reference}</span>
      </span>
    </>
  );

  return (
    <div className="field">
      <label htmlFor="sta-part">
        Pièce {optional ? "(facultatif)" : <span className="required">*</span>}
      </label>
      {value ? (
        <div className="sta-part">
          {row(value)}
          <button type="button" className="btn btn-sm" onClick={() => onChange(null)}>
            Changer
          </button>
        </div>
      ) : (
        <>
          <input
            id="sta-part"
            className="input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom ou référence de la pièce"
          />
          {found.error && <span style={{ color: "var(--danger)", fontSize: 12 }}>{found.error}</span>}
          {found.data?.items.map((p) => (
            <button type="button" key={p.id} className="sta-part" onClick={() => onChange(p)}>
              {row(p)}
            </button>
          ))}
          {found.data && !found.data.items.length && (
            <span className="muted" style={{ fontSize: 12 }}>
              Aucune pièce publiée ne correspond.
            </span>
          )}
        </>
      )}
    </div>
  );
}
