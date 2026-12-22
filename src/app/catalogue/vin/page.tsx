"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import type { VinPattern, VinPatternStatus } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Modal, Pagination, useToast } from "@/components/ui";

const LIMIT = 30;

const STATUS_LABEL: Record<VinPatternStatus, string> = {
  learned: "À valider",
  verified: "Validé",
  rejected: "Rejeté",
};

function years(p: VinPattern): string {
  if (p.year_min == null) return "—";
  return p.year_min === p.year_max ? String(p.year_min) : `${p.year_min} – ${p.year_max}`;
}

/**
 * Table VIN Kickas : les caractères 1-3 (constructeur) et 4-8 (VDS) d'un VIN désignent le modèle,
 * mais aucun constructeur ne publie sa table. Chaque client qui identifie son véhicule apprend un code ;
 * l'équipe valide ou rejette. Un code validé fait proposer le modèle d'office dans l'application.
 */
export default function VinTablePage() {
  const toast = useToast();
  const [status, setStatus] = useState<VinPatternStatus | "">("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const list = useAsync(
    () => api.vinPatterns({ status: status || undefined, search: debounced.trim() || undefined, page, limit: LIMIT }),
    [status, debounced, page],
  );
  const data = list.data;

  async function review(p: VinPattern, next: VinPatternStatus) {
    setBusyId(p.id);
    try {
      await api.reviewVinPattern(p.id, next);
      toast.push(
        next === "verified"
          ? `${p.code} → ${p.model_name} validé : proposé d'office aux clients.`
          : next === "rejected"
            ? `${p.code} → ${p.model_name} rejeté.`
            : `${p.code} remis à valider.`,
        "success",
      );
      list.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Table VIN</h1>
          <div className="sub">
            Code constructeur + VDS (caractères 1 à 8 du VIN) → modèle, appris des véhicules identifiés par les
            clients. Un code validé fait proposer son modèle d&apos;office dans l&apos;application.
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          Ajouter un code
        </button>
      </div>

      <div className="cr-filters" style={{ alignItems: "center" }}>
        {(
          [
            ["", "Tous", data ? data.counts.learned + data.counts.verified + data.counts.rejected : null],
            ["learned", "À valider", data?.counts.learned],
            ["verified", "Validés", data?.counts.verified],
            ["rejected", "Rejetés", data?.counts.rejected],
          ] as const
        ).map(([v, label, n]) => (
          <button
            key={v}
            className={"cr-filter" + (status === v ? " active" : "")}
            onClick={() => {
              setStatus(v);
              setPage(1);
            }}
          >
            {label}
            {n != null && ` (${n})`}
          </button>
        ))}
        {data && (
          <span className="muted" style={{ fontSize: 12.5 }}>
            {data.observations > 1
              ? `${data.observations} véhicules identifiés par leur VIN`
              : `${data.observations} véhicule identifié par son VIN`}
          </span>
        )}
        <input
          className="input"
          style={{ marginLeft: "auto", maxWidth: 280 }}
          placeholder="Code ou VIN, marque, modèle…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Rechercher un code VIN"
        />
      </div>

      {list.error && <ErrorBox message={list.error} />}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code VIN</th>
              <th>Modèle</th>
              <th className="num">Véhicules</th>
              <th>Années vues</th>
              <th>Statut</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.loading && !data ? (
              <tr>
                <td colSpan={6}>
                  <Loading />
                </td>
              </tr>
            ) : !data?.items.length ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    message={status || debounced ? "Aucun code ne correspond" : "Aucun code appris pour le moment"}
                    hint="Chaque client qui identifie son véhicule par son VIN dans l'application ajoute un code ici."
                  />
                </td>
              </tr>
            ) : (
              data.items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="mono" style={{ fontWeight: 600, letterSpacing: 0.5 }}>
                      {p.wmi}
                      <span className="muted">·</span>
                      {p.vds}
                    </span>
                    {p.manufacturer && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        {p.manufacturer}
                      </div>
                    )}
                  </td>
                  <td>
                    <span style={{ fontWeight: 500 }}>
                      {p.brand_name} {p.model_name}
                    </span>
                    {p.competing > 0 && p.status !== "rejected" && (
                      <div style={{ fontSize: 12, color: "var(--warning, #b7791f)" }}>
                        Code ambigu : {p.competing} autre{p.competing > 1 ? "s" : ""} modèle
                        {p.competing > 1 ? "s" : ""} pour ce code
                      </div>
                    )}
                  </td>
                  <td className="num">{p.vins}</td>
                  <td>{years(p)}</td>
                  <td>
                    <span className={"badge" + (p.status === "verified" ? " accent" : "")}>{STATUS_LABEL[p.status]}</span>
                  </td>
                  <td className="actions">
                    {p.status !== "verified" && (
                      <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => review(p, "verified")}>
                        Valider
                      </button>
                    )}
                    {p.status !== "rejected" && (
                      <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => review(p, "rejected")}>
                        Rejeter
                      </button>
                    )}
                    {p.status !== "learned" && (
                      <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => review(p, "learned")}>
                        Remettre à valider
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && data.pages > 1 && (
        <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPage={setPage} />
      )}

      {adding && (
        <AddCode
          onClose={() => setAdding(false)}
          onSaved={(p) => {
            setAdding(false);
            toast.push(`${p.code} → ${p.brand_name} ${p.model_name} ajouté et validé.`, "success");
            list.reload();
          }}
        />
      )}
    </>
  );
}

/** Code saisi par l'équipe (véhicule vu en magasin, documentation constructeur) : validé d'office. */
function AddCode({ onClose, onSaved }: { onClose: () => void; onSaved: (p: VinPattern) => void }) {
  const [vin, setVin] = useState("");
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const brands = useAsync(() => api.listBrands({ limit: 200 }), []);
  const models = useAsync(
    () => (brandId ? api.listModels({ brand_id: brandId, limit: 200 }) : Promise.resolve(null)),
    [brandId],
  );
  const clean = vin.toUpperCase().replace(/[^A-Z0-9]/g, "");

  async function submit() {
    setError(null);
    if (clean.length !== 8 && clean.length !== 17) {
      setError("Saisissez un VIN complet (17 caractères) ou ses 8 premiers caractères.");
      return;
    }
    if (!modelId) {
      setError("Choisissez la marque et le modèle.");
      return;
    }
    setBusy(true);
    try {
      const body =
        clean.length === 17
          ? { vin: clean, vehicle_model_id: modelId }
          : { wmi: clean.slice(0, 3), vds: clean.slice(3, 8), vehicle_model_id: modelId };
      onSaved(await api.createVinPattern(body));
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Ajouter un code VIN"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Enregistrement…" : "Ajouter et valider"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="form-grid">
        <div className="field">
          <label>
            VIN ou code (8 caractères) <span className="required">*</span>
          </label>
          <input
            className="input mono"
            value={vin}
            onChange={(e) => setVin(e.target.value)}
            placeholder="JTDBR32E720012345 ou JTDBR32E"
            maxLength={24}
            autoFocus
          />
          <span className="muted" style={{ fontSize: 11 }}>
            {clean.length >= 8
              ? `Code retenu : ${clean.slice(0, 3)} · ${clean.slice(3, 8)}`
              : "Seuls les 8 premiers caractères comptent : constructeur et VDS."}
          </span>
        </div>
        <div className="field">
          <label>
            Marque <span className="required">*</span>
          </label>
          <select
            className="select"
            value={brandId}
            onChange={(e) => {
              setBrandId(e.target.value);
              setModelId("");
            }}
          >
            <option value="">Choisir une marque…</option>
            {brands.data?.items.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>
            Modèle <span className="required">*</span>
          </label>
          <select className="select" value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={!brandId}>
            <option value="">{brandId ? "Choisir un modèle…" : "Choisissez d'abord la marque"}</option>
            {models.data?.items.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Modal>
  );
}
