"use client";

import { useRef, useState } from "react";
import { ApiError, apiAssetUrl } from "@/lib/api";
import { useToast } from "@/components/ui";
import { PhotoPlaceholder } from "@/components/catalogue/shared";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";

/**
 * Vignette d'image cliquable (admin) : clic = choisir / remplacer l'image, « × » = la retirer.
 * Utilisée pour la photo des modèles de véhicules et le logo des marques.
 */
export function ImageSlot({
  url,
  label,
  onUpload,
  onRemove,
  wide,
}: {
  url: string | null | undefined;
  label: string; // ex. « photo du modèle Corolla »
  onUpload: (file: File) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  wide?: boolean; // format paysage (photo de véhicule) plutôt que carré (logo)
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function run(p: Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await p;
      toast.push(ok, "success");
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Envoi impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={"img-slot" + (wide ? " wide" : "") + (busy ? " busy" : "")}>
      <button
        type="button"
        className="img-slot-btn"
        onClick={() => input.current?.click()}
        disabled={busy}
        title={url ? `Remplacer la ${label}` : `Ajouter une ${label}`}
        aria-label={url ? `Remplacer la ${label}` : `Ajouter une ${label}`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={apiAssetUrl(url)} alt="" />
        ) : (
          <span className="img-slot-empty">
            <PhotoPlaceholder size={18} />
            <span>Ajouter</span>
          </span>
        )}
      </button>
      {url && !busy && (
        <button
          type="button"
          className="img-slot-x"
          aria-label={`Retirer la ${label}`}
          onClick={() => run(onRemove(), "Image retirée.")}
        >
          ×
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 10 * 1024 * 1024) return toast.push("Image trop volumineuse (10 Mo maximum).", "error");
          run(onUpload(f), "Image enregistrée.");
        }}
      />
    </div>
  );
}
