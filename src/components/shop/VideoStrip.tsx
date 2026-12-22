"use client";

import Link from "next/link";
import { api, apiAssetUrl } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";

/** Vidéos sur l'accueil de la boutique. Rien ne s'affiche s'il n'y en a aucune. */
export function VideoStrip() {
  const feed = useAsync(() => api.videoFeed({ limit: 12 }), []);
  if (!feed.data?.items.length) return null;
  return (
    <section className="vs" aria-label="Vidéos">
      <div className="vs-head">
        <div>
          <h2>En vidéo</h2>
          <span className="muted">Conseils et pièces en moins d&apos;une minute</span>
        </div>
        <Link href="/boutique/videos">Tout voir</Link>
      </div>
      <div className="vs-row">
        {feed.data.items.map((v) => (
          <Link key={v.id} href={`/boutique/videos/${v.id}`} className="vs-item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={apiAssetUrl(v.thumbnail_url)} alt="" loading="lazy" />
            <i aria-hidden="true">▶</i>
            <span>{v.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
