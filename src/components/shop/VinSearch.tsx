"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LoginLink } from "@/components/shop/LoginLink";
import { notify, PROFILE_CHANGED } from "@/lib/account";
import type { ShopFacetBrand, VinLookup } from "@/lib/types";
import { ErrorBox, useToast } from "@/components/ui";

type Pick = { brandId: string; modelId: string; year?: number };

const CLEAN = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 17);

/**
 * Trouver ses pièces à partir du VIN (champ E de la carte grise) ou des autres champs de la carte grise.
 * Le VIN donne la marque et l'année ; le client choisit ensuite son modèle parmi ceux de la marque.
 */
export function VinSearch({
  brands,
  canBuy,
  onPick,
  onClose,
  embedded = false,
}: {
  brands: ShopFacetBrand[];
  canBuy: boolean;
  onPick: (p: Pick) => void;
  onClose?: () => void;
  /** Intégré dans un autre bloc (hero de la boutique) : ni carte ni bouton de fermeture. */
  embedded?: boolean;
}) {
  const [tab, setTab] = useState<"vin" | "cg">("vin");
  return (
    <div className={embedded ? "vin-panel embedded" : "card card-pad vin-panel"}>
      <div className="row-between">
        <div className="vin-tabs" role="tablist">
          <button role="tab" aria-selected={tab === "vin"} className={"vin-tab" + (tab === "vin" ? " active" : "")} onClick={() => setTab("vin")}>
            Par numéro VIN
          </button>
          <button role="tab" aria-selected={tab === "cg"} className={"vin-tab" + (tab === "cg" ? " active" : "")} onClick={() => setTab("cg")}>
            Avec ma carte grise
          </button>
        </div>
        {onClose && !embedded && (
          <button className="cat-row-remove" aria-label="Fermer la recherche par VIN" onClick={onClose}>
            ×
          </button>
        )}
      </div>
      {tab === "vin" ? (
        <VinTab canBuy={canBuy} onPick={onPick} />
      ) : (
        <CarteGriseTab brands={brands} canBuy={canBuy} onPick={onPick} />
      )}
    </div>
  );
}

function VinTab({ canBuy, onPick }: { canBuy: boolean; onPick: (p: Pick) => void }) {
  const toast = useToast();
  const { isGuest } = useAuth();
  const [vin, setVin] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<VinLookup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modelId, setModelId] = useState("");
  const [year, setYear] = useState("");
  const [saved, setSaved] = useState(false);

  async function lookup(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const r = await api.lookupVin(vin);
      setRes(r);
      setModelId("");
      setYear(r.years?.[0] ? String(r.years[0]) : "");
      if (!r.valid) setError(r.error);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Recherche impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function saveToGarage() {
    if (!res || !modelId) return;
    try {
      await api.saveVehicle({ vehicle_model_id: modelId, year: year ? Number(year) : null, vin: res.vin });
      setSaved(true);
      notify(PROFILE_CHANGED);
      toast.push("Véhicule ajouté à votre garage.", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.detail : "Enregistrement impossible.", "error");
    }
  }

  const models = res?.models ?? [];
  return (
    <>
      <form className="vin-row" onSubmit={lookup}>
        <input
          className="input vin-input"
          value={vin}
          onChange={(e) => setVin(CLEAN(e.target.value))}
          placeholder="ex. LGXCE4CB5N0012345"
          aria-label="Numéro VIN (17 caractères)"
          autoFocus
          spellCheck={false}
        />
        <span className={"vin-count" + (vin.length === 17 ? " ok" : "")}>{vin.length}/17</span>
        <button className="btn btn-primary" disabled={busy || vin.length !== 17}>
          {busy ? "…" : "Identifier"}
        </button>
      </form>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
        Le VIN (numéro de châssis) figure au champ <strong>E</strong> de la carte grise, en bas du pare-brise côté
        conducteur et sur le montant de la portière.
      </div>
      {error && (
        <div style={{ marginTop: 10 }}>
          <ErrorBox message={error} />
        </div>
      )}
      {res?.valid && (
        <div className="vin-result">
          <div className="vin-facts">
            <div>
              <span>Constructeur</span>
              {res.manufacturer ?? "Non reconnu"}
            </div>
            <div>
              <span>Pays</span>
              {res.country ?? "—"}
            </div>
            <div>
              <span>Année modèle</span>
              {res.years?.length ? res.years.join(" ou ") : "—"}
            </div>
            {res.checksum_ok === false && (
              <div style={{ color: "var(--danger)" }}>
                <span>Contrôle</span>Clé de contrôle invalide : vérifiez la saisie
              </div>
            )}
          </div>
          {res.brand && models.length > 0 ? (
            <>
              <div style={{ fontSize: 13 }}>
                <strong>Quel est votre modèle {res.brand.name} ?</strong>
              </div>
              <div className="vin-models">
                {models.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={"vin-model" + (modelId === m.id ? " active" : "")}
                    onClick={() => setModelId(m.id)}
                  >
                    {m.name}
                    <small>{m.product_count} pièce{m.product_count > 1 ? "s" : ""}</small>
                  </button>
                ))}
              </div>
              <div className="vin-row">
                {(res.years?.length ?? 0) > 1 ? (
                  <select className="select" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Année">
                    {res.years!.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                ) : null}
                <button
                  className="btn btn-primary"
                  disabled={!modelId}
                  onClick={() => onPick({ brandId: res.brand!.id, modelId, year: year ? Number(year) : undefined })}
                >
                  Voir les pièces compatibles
                </button>
                {canBuy && !isGuest && modelId && !saved && (
                  <button className="btn" onClick={saveToGarage}>
                    + Enregistrer dans mon garage
                  </button>
                )}
                {saved && <span className="muted">✓ Enregistré dans votre garage</span>}
              </div>
            </>
          ) : (
            <div className="ret-info">
              {res.brand
                ? `Aucun modèle ${res.brand.name} n'est encore référencé.`
                : "Ce constructeur n'est pas encore dans notre référentiel."}{" "}
              Envoyez la photo de votre carte grise au vendeur : il vous trouve la bonne pièce.
              {canBuy && <SendCarteGrise vin={res.vin} />}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function CarteGriseTab({ brands, canBuy, onPick }: { brands: ShopFacetBrand[]; canBuy: boolean; onPick: (p: Pick) => void }) {
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [date, setDate] = useState("");
  const brand = brands.find((b) => b.id === brandId);
  const year = /^\d{4}$/.test(date.slice(-4)) ? Number(date.slice(-4)) : undefined;

  return (
    <div className="cg-card">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="muted" style={{ fontSize: 13 }}>
          Recopiez les champs de votre carte grise : <strong>D.1</strong> (marque), <strong>D.3</strong> (dénomination
          commerciale) et <strong>B</strong> (date de 1<sup>re</sup> mise en circulation).
        </div>
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
          <div className="field">
            <label htmlFor="cg-brand">D.1 — Marque</label>
            <select
              id="cg-brand"
              className="select"
              value={brandId}
              onChange={(e) => {
                setBrandId(e.target.value);
                setModelId("");
              }}
            >
              <option value="">— Choisir —</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cg-model">D.3 — Modèle</label>
            <select id="cg-model" className="select" value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={!brand}>
              <option value="">— Choisir —</option>
              {brand?.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.product_count ? ` (${m.product_count})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cg-date">B — 1re mise en circulation</label>
            <input
              id="cg-date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value.replace(/[^\d/]/g, "").slice(0, 10))}
              placeholder="jj/mm/aaaa"
              inputMode="numeric"
            />
          </div>
        </div>
        <div className="vin-row">
          <button
            className="btn btn-primary"
            disabled={!brandId || !modelId}
            onClick={() => onPick({ brandId, modelId, year })}
          >
            Voir les pièces compatibles
          </button>
        </div>
        <div className="ret-info">
          Modèle introuvable ou doute sur la motorisation ? Envoyez la photo de votre carte grise au vendeur, il vous
          répond avec les bonnes références.
          {canBuy ? <SendCarteGrise /> : null}
        </div>
      </div>
      <div className="cg-mock" aria-hidden="true">
        <div><b>A</b> 1234 AB 01</div>
        <div className="hl"><b>B</b> 14/03/2018</div>
        <div className="hl"><b>D.1</b> TOYOTA</div>
        <div><b>D.2</b> ZRE172L-GEFNKW</div>
        <div className="hl"><b>D.3</b> COROLLA</div>
        <div className="hl"><b>E</b> JTDBR32E720123456</div>
        <div><b>P.1</b> 1598 cm³ · <b>P.3</b> ESS</div>
      </div>
    </div>
  );
}

/** Envoie la photo de la carte grise dans la discussion avec le vendeur. */
function SendCarteGrise({ vin }: { vin?: string }) {
  const toast = useToast();
  const { isGuest } = useAuth();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function send(file: File) {
    setBusy(true);
    try {
      const conv = await api.myDiscussion();
      await api.sendMyPhoto(
        conv.id,
        file,
        `Carte grise de mon véhicule${vin ? ` (VIN ${vin})` : ""} : pouvez-vous me trouver les pièces compatibles ?`,
      );
      setSent(true);
      toast.push("Photo envoyée au vendeur.", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.detail : "Envoi impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (isGuest)
    return (
      <div style={{ marginTop: 8 }}>
        <LoginLink className="btn btn-sm">Se connecter pour l&apos;envoyer</LoginLink>
      </div>
    );

  return (
    <div style={{ marginTop: 8 }}>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) send(f);
          e.target.value = "";
        }}
      />
      {sent ? (
        <span>
          ✓ Photo envoyée — <Link href="/boutique/messages">suivre la discussion</Link>
        </span>
      ) : (
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => ref.current?.click()}>
          📷 {busy ? "Envoi…" : "Envoyer la photo de ma carte grise"}
        </button>
      )}
    </div>
  );
}
