"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { apiAssetUrl } from "@/lib/api";
import { PhotoPlaceholder } from "./shared";

/** Forme minimale d'une photo affichable (fiche catalogue, véhicule du garage…). */
export type CarouselPhoto = { id: string; url: string; thumbnail_url: string; caption?: string | null };

/**
 * Carrousel de photos : flèches, glissement au doigt / à la souris, flèches du clavier,
 * compteur, points et vignettes. Clic sur l'image = plein écran (avec la même navigation).
 * Contrôlé (index / onIndexChange) pour que le parent sache quelle photo est affichée.
 */
export function PhotoCarousel<P extends CarouselPhoto>({
  photos,
  index,
  onIndexChange,
  alt,
  badge,
  showThumbs = true,
  showCaption = true,
  extraThumb,
}: {
  photos: P[];
  index: number;
  onIndexChange: (i: number) => void;
  alt: string;
  badge?: (photo: P) => ReactNode; // ex. « Principale »
  showThumbs?: boolean;
  showCaption?: boolean;
  extraThumb?: ReactNode; // ex. bouton « + » d'ajout (admin)
}) {
  const count = photos.length;
  const [zoomed, setZoomed] = useState(false);
  const [drag, setDrag] = useState(0); // décalage en px pendant un glissement
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);

  const go = useCallback(
    (i: number) => {
      if (count === 0) return;
      onIndexChange((i + count) % count); // boucle aux extrémités
    },
    [count, onIndexChange],
  );

  // Garde la vignette active visible dans la bande.
  useEffect(() => {
    const el = thumbsRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [index]);

  function onPointerDown(e: React.PointerEvent) {
    if (count < 2) return;
    start.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    if (!start.current.moved && Math.abs(dx) > 6) {
      start.current.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (start.current.moved) setDrag(dx);
  }
  function onPointerUp() {
    if (!start.current) return;
    const width = viewport.current?.clientWidth ?? 1;
    if (start.current.moved && Math.abs(drag) > width * 0.18) go(index + (drag < 0 ? 1 : -1));
    setDrag(0);
    // Laisse le clic suivant savoir qu'il s'agissait d'un glissement.
    setTimeout(() => (start.current = null), 0);
  }

  if (count === 0) {
    return (
      <div className="pc-viewport pc-empty">
        <PhotoPlaceholder size={44} />
        <span>Pas encore de photo</span>
      </div>
    );
  }

  const current = photos[Math.min(index, count - 1)];

  return (
    <div className="pc">
      <div
        ref={viewport}
        className="pc-viewport"
        tabIndex={0}
        role="region"
        aria-roledescription="carrousel"
        aria-label={`Photos — ${index + 1} sur ${count}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1);
          else if (e.key === "ArrowLeft") go(index - 1);
          else if (e.key === "Enter") setZoomed(true);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className={"pc-track" + (drag ? " dragging" : "")}
          style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))` }}
        >
          {photos.map((p, i) => (
            <button
              type="button"
              key={p.id}
              className="pc-slide"
              aria-hidden={i !== index}
              tabIndex={-1}
              onClick={() => {
                if (!start.current?.moved) setZoomed(true);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={apiAssetUrl(p.url)}
                alt={p.caption ?? alt}
                draggable={false}
                loading={Math.abs(i - index) <= 1 ? "eager" : "lazy"}
              />
            </button>
          ))}
        </div>

        {badge && <div className="pc-badge">{badge(current)}</div>}

        {count > 1 && (
          <>
            <button
              type="button"
              className="pc-arrow prev"
              aria-label="Photo précédente"
              onClick={() => go(index - 1)}
            >
              <Chevron dir="left" />
            </button>
            <button
              type="button"
              className="pc-arrow next"
              aria-label="Photo suivante"
              onClick={() => go(index + 1)}
            >
              <Chevron dir="right" />
            </button>
            <div className="pc-counter">
              {index + 1} / {count}
            </div>
            <div className="pc-dots" aria-hidden="true">
              {photos.map((p, i) => (
                <span key={p.id} className={i === index ? "on" : ""} />
              ))}
            </div>
          </>
        )}
        <span className="pc-zoom-hint" aria-hidden="true">
          <ZoomIcon />
        </span>
      </div>

      {showCaption && current.caption && <div className="pc-caption">{current.caption}</div>}

      {showThumbs && (count > 1 || extraThumb) && (
        <div className="pc-thumbs" ref={thumbsRef}>
          {photos.map((p, i) => (
            <button
              type="button"
              key={p.id}
              className={"pc-thumb" + (i === index ? " active" : "")}
              onClick={() => go(i)}
              aria-label={`Afficher la photo ${i + 1}`}
              title={p.caption ?? undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={apiAssetUrl(p.thumbnail_url)} alt="" loading="lazy" />
            </button>
          ))}
          {extraThumb}
        </div>
      )}

      {zoomed && (
        <Lightbox photos={photos} index={index} onIndex={go} onClose={() => setZoomed(false)} />
      )}
    </div>
  );
}

function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: CarouselPhoto[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex(index + 1);
      else if (e.key === "ArrowLeft") onIndex(index - 1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, onIndex, onClose]);

  const p = photos[index];
  return (
    <div className="pc-lightbox" role="dialog" aria-modal="true" onMouseDown={onClose}>
      <button type="button" className="pc-lb-close" aria-label="Fermer" onClick={onClose}>
        ×
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={apiAssetUrl(p.url)}
        alt={p.caption ?? ""}
        onMouseDown={(e) => e.stopPropagation()}
      />
      {photos.length > 1 && (
        <>
          <button
            type="button"
            className="pc-arrow prev lb"
            aria-label="Photo précédente"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => onIndex(index - 1)}
          >
            <Chevron dir="left" />
          </button>
          <button
            type="button"
            className="pc-arrow next lb"
            aria-label="Photo suivante"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => onIndex(index + 1)}
          >
            <Chevron dir="right" />
          </button>
        </>
      )}
      <div className="pc-lb-caption">
        {p.caption && <span>{p.caption}</span>}
        {photos.length > 1 && (
          <span className="pc-lb-count">
            {index + 1} / {photos.length}
          </span>
        )}
      </div>
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === "left" ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
    </svg>
  );
}

function ZoomIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}
