"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { VehicleBrand } from "@/lib/types";
import { ErrorBox, Modal } from "@/components/ui";

/** Valeur spéciale des listes déroulantes « Marque » / « Modèle » : ouvre la création. */
export const NEW_OPTION = "__new__";

/**
 * Ajout rapide d'une marque (avec son premier modèle) ou d'un modèle, sans quitter la fiche.
 * - brand = null : nouvelle marque + modèle
 * - brand fournie : nouveau modèle de cette marque
 */
export function VehicleQuickAdd({
  brand,
  brands,
  onClose,
  onCreated,
}: {
  brand: VehicleBrand | null;
  brands: VehicleBrand[];
  onClose: () => void;
  onCreated: (brandId: string, modelId: string) => void;
}) {
  const [brandName, setBrandName] = useState("");
  const [modelName, setModelName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const norm = (v: string) => v.trim().toLowerCase();
  // Marque déjà connue (saisie avec une autre casse) : on la réutilise au lieu d'un doublon.
  const existing = brand ?? brands.find((b) => norm(b.name) === norm(brandName)) ?? null;

  // Pas de <form> : la boîte s'ouvre à l'intérieur du formulaire de la fiche (formulaires imbriqués).
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      submit();
    }
  };

  async function submit() {
    if (busy) return;
    if (!brand && !brandName.trim()) return setError("Indiquez le nom de la marque.");
    if (!modelName.trim()) return setError("Indiquez le nom du modèle.");
    setBusy(true);
    setError(null);
    try {
      const b = existing ?? (await api.createBrand({ name: brandName.trim() }));
      const known = existing
        ? (await api.brandModels(existing.id)).find((m) => norm(m.name) === norm(modelName))
        : undefined;
      const m = known ?? (await api.createModel({ brand_id: b.id, name: modelName.trim() }));
      onCreated(b.id, m.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Création impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={brand ? `Nouveau modèle ${brand.name}` : "Nouvelle marque de véhicule"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "…" : "Créer et sélectionner"}
          </button>
        </>
      }
    >
      <div>
        {error && <ErrorBox message={error} />}
        <div className="form-grid">
          {!brand && (
            <div className="field">
              <label>
                Marque <span className="required">*</span>
              </label>
              <input
                className="input"
                autoFocus
                maxLength={120}
                placeholder="ex. Changan, Geely, BYD…"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                onKeyDown={onEnter}
              />
              {existing && (
                <span className="muted" style={{ fontSize: 12 }}>
                  « {existing.name} » existe déjà : le modèle y sera ajouté.
                </span>
              )}
            </div>
          )}
          <div className="field">
            <label>
              Modèle <span className="required">*</span>
            </label>
            <input
              className="input"
              autoFocus={!!brand}
              maxLength={120}
              placeholder="ex. Alsvin, CS35 Plus…"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              onKeyDown={onEnter}
            />
          </div>
        </div>
        <p className="muted" style={{ fontSize: 12.5, marginBottom: 0 }}>
          La marque et le modèle seront ajoutés au référentiel (menu Modèles) et proposés pour les
          prochaines fiches, ainsi qu&apos;aux clients dans « Mon garage ».
        </p>
      </div>
    </Modal>
  );
}
