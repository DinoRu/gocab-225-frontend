"use client";

import { useState } from "react";
import { api, apiAssetUrl } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { StatusViewer } from "./StatusViewer";

/** Bulles des statuts en ligne. Anneau orange : pas encore vu. Rien ne s'affiche s'il n'y en a aucun. */
export function StatusBubbles() {
  const list = useAsync(() => api.shopStatuses(), []);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);

  // Une erreur ici ne doit pas gêner la boutique : pas de bulles, c'est tout.
  if (!list.data?.length) return null;

  return (
    <>
      <section className="stb" aria-label="Statuts">
        {list.data.map((s) => {
          const isSeen = s.seen || seen.has(s.id);
          return (
            <button
              key={s.id}
              type="button"
              className={"stb-item" + (isSeen ? " seen" : "")}
              onClick={() => setOpen(s.id)}
              aria-label={`Statut : ${s.title}${s.media_type === "video" ? ", vidéo" : ""}${isSeen ? ", déjà vu" : ""}`}
            >
              <span className="stb-ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={apiAssetUrl(s.thumbnail_url)} alt="" />
                {s.media_type === "video" && <span className="stb-play">▶</span>}
              </span>
              <span className="stb-title">{s.title}</span>
            </button>
          );
        })}
      </section>
      {open && (
        <StatusViewer
          statuses={list.data}
          startId={open}
          onSeen={(id) => setSeen((prev) => (prev.has(id) ? prev : new Set(prev).add(id)))}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
