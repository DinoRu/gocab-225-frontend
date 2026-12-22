"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiAssetUrl } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import type { ShopStatus } from "@/lib/types";
import { useCart } from "./CartContext";

const PHOTO_MS = 6000;

/** « Économie de données » activée sur le téléphone : la vidéo attend un appui. */
function dataSaver(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return c?.saveData === true;
}

function sizeLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb < 1 ? `${Math.ceil(bytes / 1024)} Ko` : `${mb.toFixed(1).replace(".", ",")} Mo`;
}

const send = (id: string, kind: "view" | "click" | "share") => {
  // Mesure d'audience : un échec est sans effet pour le client.
  api.recordStatusEvent(id, kind).catch(() => {});
};

/**
 * Statuts en plein écran, enchaînés à partir de `startId`. Clic à droite / à gauche : suivant /
 * précédent ; rester appuyé : pause ; Échap : fermer.
 */
export function StatusViewer({
  statuses,
  startId,
  onSeen,
  onClose,
}: {
  statuses: ShopStatus[];
  startId: string;
  onSeen?: (id: string) => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(() => Math.max(0, statuses.findIndex((s) => s.id === startId)));
  const [held, setHeld] = useState(false);
  const [muted, setMuted] = useState(false);
  /** Vidéo en attente d'un appui (économie de données, ou lecture refusée par le navigateur). */
  const [blocked, setBlocked] = useState(false);
  const [adding, setAdding] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const pressedAt = useRef(0);
  const { enabled: canBuy, add } = useCart();

  const status = statuses[index];
  const isVideo = status.media_type === "video";
  const latest = useRef({ onSeen, onClose });
  latest.current = { onSeen, onClose };

  const next = useCallback(() => {
    if (index + 1 >= statuses.length) latest.current.onClose();
    else setIndex(index + 1);
  }, [index, statuses.length]);
  const previous = useCallback(() => {
    if (index > 0) setIndex(index - 1);
    else {
      elapsed.current = 0;
      if (video.current) video.current.currentTime = 0;
    }
  }, [index]);

  // Nouveau statut affiché : compteur remis à zéro, vue enregistrée, image suivante préchargée.
  useEffect(() => {
    elapsed.current = 0;
    setBlocked(isVideo && dataSaver());
    send(status.id, "view");
    latest.current.onSeen?.(status.id);
    const after = statuses[index + 1];
    if (after) new Image().src = apiAssetUrl(after.poster_url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.id]);

  // Lecture / pause de la vidéo. Son refusé (page ouverte par un lien) : on relance en muet.
  useEffect(() => {
    const v = video.current;
    if (!v || blocked) return;
    if (held) {
      v.pause();
      return;
    }
    v.play().catch((e: DOMException) => {
      if (e.name !== "NotAllowedError") return;
      if (!v.muted) {
        v.muted = true;
        setMuted(true);
        v.play().catch(() => setBlocked(true));
      } else setBlocked(true);
    });
  }, [status.id, held, blocked]);

  // Barre d'avancement ; une photo passe à la suivante au bout de 6 s.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      let done = 0;
      if (isVideo) {
        const v = video.current;
        done = v && v.duration ? v.currentTime / v.duration : 0;
      } else {
        // Onglet en arrière-plan : le temps passé caché ne compte pas.
        if (!held) elapsed.current += Math.min(now - last, 100);
        done = elapsed.current / PHOTO_MS;
      }
      last = now;
      if (bar.current) bar.current.style.width = `${Math.min(done, 1) * 100}%`;
      if (!isVideo && done >= 1) next();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isVideo, held, next, status.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current.onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") previous();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [next, previous]);

  // La page derrière ne défile pas ; le focus revient à la bulle à la fermeture.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  const press = {
    onPointerDown: () => {
      pressedAt.current = Date.now();
      setHeld(true);
    },
    onPointerUp: () => setHeld(false),
    onPointerLeave: () => setHeld(false),
    onPointerCancel: () => setHeld(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  /** Un appui long met en pause : le relâcher ne change pas de statut. */
  const tap = (go: () => void) => (e: React.MouseEvent) => {
    if (e.detail === 0 || Date.now() - pressedAt.current < 350) go();
  };

  async function share() {
    const url = `${window.location.origin}/boutique/statuts/${status.id}`;
    const text = [
      status.caption ?? status.title,
      status.product && `${status.product.designation} — ${formatFCFA(status.product.price_ttc)}`,
    ]
      .filter(Boolean)
      .join("\n");
    send(status.id, "share");
    setHeld(true);
    try {
      if (navigator.share) await navigator.share({ title: status.title, text, url });
      else window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener");
    } catch {
      /* partage annulé */
    } finally {
      setHeld(false);
    }
  }

  const p = status.product;
  // Aperçu de l'équipe : pas de panier, le bouton mène à la fiche.
  const action = status.action === "cart" && !canBuy ? "product" : status.action;
  const click = () => send(status.id, "click");

  return (
    <div className="stv" role="dialog" aria-modal="true" aria-label={`Statut : ${status.title}`} ref={root} tabIndex={-1}>
      <button type="button" className="stv-arrow" onClick={previous} disabled={index === 0} aria-label="Précédent">
        ‹
      </button>
      <div className="stv-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="stv-back" src={apiAssetUrl(status.poster_url)} alt="" />
        {isVideo ? (
          <video
            key={status.id}
            ref={video}
            className="stv-media"
            src={blocked ? undefined : apiAssetUrl(status.media_url)}
            poster={apiAssetUrl(status.poster_url)}
            muted={muted}
            playsInline
            preload="auto"
            onEnded={next}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={status.id} className="stv-media" src={apiAssetUrl(status.media_url)} alt={status.caption ?? status.title} />
        )}
        <div className="stv-shade" />
        <button type="button" className="stv-zone prev" aria-label="Statut précédent" {...press} onClick={tap(previous)} />
        <button type="button" className="stv-zone next" aria-label="Statut suivant" {...press} onClick={tap(next)} />
        {blocked && (
          <button type="button" className="stv-play" onClick={() => setBlocked(false)}>
            ▶ Lire la vidéo · {sizeLabel(status.size_bytes)}
          </button>
        )}

        <div className="stv-top">
          <div className="stv-bars" aria-hidden="true">
            {statuses.map((s, i) => (
              <span key={s.id}>
                <i key={i === index ? "on" : "off"} ref={i === index ? bar : undefined} style={{ width: i < index ? "100%" : 0 }} />
              </span>
            ))}
          </div>
          <div className="stv-head">
            <strong>{status.title}</strong>
            {isVideo && (
              <button type="button" className="stv-icon" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Activer le son" : "Couper le son"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M11 5 6 9H3v6h3l5 4z" />
                  <path d={muted ? "m16 9 5 6m0-6-5 6" : "M15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"} />
                </svg>
              </button>
            )}
            <button type="button" className="stv-icon" onClick={share} aria-label="Partager">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="18" cy="5" r="2.5" />
                <circle cx="6" cy="12" r="2.5" />
                <circle cx="18" cy="19" r="2.5" />
                <path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" />
              </svg>
            </button>
            <button type="button" className="stv-icon" onClick={onClose} aria-label="Fermer">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="stv-foot">
          {status.caption && <p>{status.caption}</p>}
          {p && (
            <Link href={`/boutique/produits/${p.id}`} className="stv-part" onClick={click}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.thumbnail_url && <img src={apiAssetUrl(p.thumbnail_url)} alt="" />}
              <div>
                <span>{p.designation}</span>
                <b>{formatFCFA(p.price_ttc)}</b>
              </div>
              <span aria-hidden="true">›</span>
            </Link>
          )}
          {action === "product" && p && (
            <Link href={`/boutique/produits/${p.id}`} className="stv-cta" onClick={click}>
              Voir la pièce
            </Link>
          )}
          {action === "cart" && p && (
            <button
              type="button"
              className="stv-cta"
              disabled={adding}
              onClick={async () => {
                click();
                setAdding(true);
                await add(p.id);
                setAdding(false);
              }}
            >
              {p.stock_quantity > 0 ? "Ajouter au panier" : "Pré-commander"}
            </button>
          )}
          {action === "chat" && (
            <Link href={p ? `/boutique/messages?produit=${p.id}` : "/boutique/messages"} className="stv-cta" onClick={click}>
              Discuter avec l&apos;équipe
            </Link>
          )}
        </div>
      </div>
      <button type="button" className="stv-arrow" onClick={next} disabled={index === statuses.length - 1} aria-label="Suivant">
        ›
      </button>
    </div>
  );
}
