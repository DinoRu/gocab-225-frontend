"use client";

import { useEffect, useRef, useState } from "react";

/** Contenu du QR de retrait : « KICKAS-RETRAIT:<n° de commande>:<code> » (voir l'API). */
const PREFIX = "KICKAS-RETRAIT:";

/** Lit un QR scanné (caméra ou douchette) ou un code tapé : n° de commande éventuel et code. */
export function parsePickupScan(raw: string): { orderNumber: string | null; code: string } {
  const text = raw.replace(/\s/g, "");
  if (text.toUpperCase().startsWith(PREFIX)) {
    const rest = text.slice(PREFIX.length);
    const i = rest.lastIndexOf(":");
    return { orderNumber: i > 0 ? rest.slice(0, i) : null, code: rest.slice(i + 1).toUpperCase() };
  }
  return { orderNumber: null, code: text.toUpperCase() };
}

/** QR code dessiné à partir de la grille envoyée par l'API (une chaîne de « 0 »/« 1 » par rangée). */
export function QrMatrix({ modules, size = 168, label }: { modules: string[]; size?: number; label?: string }) {
  const n = modules.length;
  const quiet = 2;
  const total = n + quiet * 2;
  let d = "";
  modules.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row.charCodeAt(c) === 49) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
  });
  return (
    <svg
      className="qr-matrix"
      role="img"
      aria-label={label ?? "QR code"}
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

type Detector = { detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

/** Le navigateur sait-il lire un QR code avec la caméra (Chrome, Edge, Android) ? */
export function canScanQr(): boolean {
  return typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Lecture d'un QR code à la caméra (API BarcodeDetector du navigateur, sans bibliothèque).
 * Une douchette de scan USB marche aussi sans ce composant : elle « tape » le contenu du QR.
 */
export function QrScanner({ onResult, onCancel }: { onResult: (text: string) => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const Ctor = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
    const detector = new Ctor({ formats: ["qr_code"] });

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            if (found[0]?.rawValue) {
              onResult(found[0].rawValue);
              return;
            }
          } catch {
            /* image pas encore prête : on réessaie */
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        setError("Caméra indisponible : autorisez-la dans le navigateur, ou tapez le code.");
      }
    }
    start();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="qr-scan">
      {error ? (
        <div className="muted">{error}</div>
      ) : (
        <>
          <video ref={video} className="qr-scan-video" muted playsInline />
          <div className="qr-scan-hint">Placez le QR code du client dans le cadre</div>
        </>
      )}
      <button type="button" className="btn btn-sm" onClick={onCancel}>
        Fermer la caméra
      </button>
    </div>
  );
}
