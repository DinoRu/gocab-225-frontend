"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import type { PickupPoint, PickupPointInput } from "@/lib/types";
import { ConfirmDialog, EmptyState, ErrorBox, Loading, Modal, useToast } from "@/components/ui";

const PickupMap = dynamic(() => import("@/components/map/PickupMap").then((m) => m.PickupMap), {
  ssr: false,
  loading: () => <div className="pmap pmap-loading" style={{ height: 480 }} />,
});

const EMPTY: PickupPointInput = {
  name: "",
  city: "Abidjan",
  area: "",
  address: "",
  phone: "",
  opening_hours: "Lun–Sam 8h–18h",
  latitude: NaN,
  longitude: NaN,
  accepts_cash: true,
  is_active: true,
};

export default function PickupPointsAdminPage() {
  const toast = useToast();
  const points = useAsync(() => api.adminPickupPoints(), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id?: string; data: PickupPointInput } | null>(null);
  const [deleting, setDeleting] = useState<PickupPoint | null>(null);
  const [busy, setBusy] = useState(false);

  const list = points.data ?? [];

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deletePickupPoint(deleting.id);
      toast.push(
        deleting.order_count ? `« ${deleting.name} » désactivé (commandes liées conservées).` : `« ${deleting.name} » supprimé.`,
        "success",
      );
      setDeleting(null);
      points.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Suppression impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Points de retrait</h1>
          <div className="sub">
            Les clients y récupèrent leurs commandes et peuvent y payer en espèces. Les points ouverts sont
            visibles sur la carte de la boutique.
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ data: { ...EMPTY } })}>
          + Nouveau point
        </button>
      </div>

      {points.error && <ErrorBox message={points.error} />}
      {points.loading && !points.data ? (
        <Loading />
      ) : (
        <div className="pp-layout">
          <div className="card" style={{ padding: 8 }}>
            <PickupMap
              points={list}
              selectedId={selected}
              onSelect={(p) => setSelected(p.id)}
              height={520}
            />
          </div>
          <div className="pp-list">
            {list.length === 0 && (
              <div className="card">
                <EmptyState
                  message="Aucun point de retrait"
                  hint="Ajoutez vos points : les clients pourront y retirer et payer leurs commandes."
                />
              </div>
            )}
            {list.map((p) => (
              <div
                key={p.id}
                className={
                  "card card-pad pp-item" + (p.id === selected ? " active" : "") + (p.is_active ? "" : " inactive")
                }
                onClick={() => setSelected(p.id)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>
                    {p.name}
                    {!p.is_active && <span className="muted" style={{ fontWeight: 400 }}> · fermé</span>}
                  </div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {[p.area, p.city].filter(Boolean).join(", ")}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    {p.accepts_cash ? "Espèces + Mobile Money" : "Mobile Money uniquement"}
                    {p.opening_hours && ` · ${p.opening_hours}`}
                  </div>
                  {!!p.order_count && (
                    <div className="muted" style={{ fontSize: 12 }}>
                      {p.order_count} commande{p.order_count > 1 ? "s" : ""}
                    </div>
                  )}
                </div>
                <div className="row-flex" style={{ gap: 6, flex: "none" }}>
                  <button
                    className="btn btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      const { id, order_count: _c, ...data } = p;
                      void _c;
                      setEditing({ id, data });
                    }}
                  >
                    Modifier
                  </button>
                  <button
                    className="btn btn-sm"
                    aria-label={`Supprimer ${p.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleting(p);
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {editing && (
        <PointDialog
          initial={editing.data}
          id={editing.id}
          others={list.filter((p) => p.id !== editing.id)}
          onClose={() => setEditing(null)}
          onSaved={(p) => {
            setEditing(null);
            setSelected(p.id);
            points.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Supprimer le point de retrait"
          message={
            deleting.order_count
              ? `« ${deleting.name} » est lié à des commandes : il sera fermé (masqué de la boutique) et non supprimé.`
              : `Supprimer « ${deleting.name} » ?`
          }
          confirmLabel={deleting.order_count ? "Fermer le point" : "Supprimer"}
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
          busy={busy}
        />
      )}
    </>
  );
}

function PointDialog({
  initial,
  id,
  others,
  onClose,
  onSaved,
}: {
  initial: PickupPointInput;
  id?: string;
  others: PickupPoint[];
  onClose: () => void;
  onSaved: (p: PickupPoint) => void;
}) {
  const toast = useToast();
  const [d, setD] = useState<PickupPointInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<PickupPointInput>) => setD((x) => ({ ...x, ...patch }));
  const hasPos = Number.isFinite(d.latitude) && Number.isFinite(d.longitude);

  function locate() {
    if (!navigator.geolocation) return setError("Géolocalisation indisponible sur cet appareil.");
    navigator.geolocation.getCurrentPosition(
      (pos) => set({ latitude: round(pos.coords.latitude), longitude: round(pos.coords.longitude) }),
      () => setError("Position introuvable : placez le repère sur la carte."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const p = await api.savePickupPoint(d, id);
      toast.push(id ? "Point de retrait mis à jour." : "Point de retrait ajouté.", "success");
      onSaved(p);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={id ? `Modifier — ${initial.name}` : "Nouveau point de retrait"}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !d.name.trim() || !hasPos}>
            {busy ? "…" : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="form-grid cat-grid-2">
        <div className="field">
          <label htmlFor="pp-name">Nom *</label>
          <input id="pp-name" className="input" maxLength={120} value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="ex. Kickas Plateau" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="pp-phone">Téléphone</label>
          <input id="pp-phone" className="input" maxLength={30} value={d.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} placeholder="07 00 00 00 00" />
        </div>
        <div className="field">
          <label htmlFor="pp-area">Commune / quartier</label>
          <input id="pp-area" className="input" maxLength={120} value={d.area ?? ""} onChange={(e) => set({ area: e.target.value })} placeholder="ex. Cocody Angré" />
        </div>
        <div className="field">
          <label htmlFor="pp-city">Ville</label>
          <input id="pp-city" className="input" maxLength={80} value={d.city} onChange={(e) => set({ city: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pp-hours">Horaires</label>
          <input id="pp-hours" className="input" maxLength={200} value={d.opening_hours ?? ""} onChange={(e) => set({ opening_hours: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pp-addr">Indications</label>
          <input id="pp-addr" className="input" maxLength={2000} value={d.address ?? ""} onChange={(e) => set({ address: e.target.value })} placeholder="ex. En face de la pharmacie…" />
        </div>
      </div>
      <div className="row-flex" style={{ gap: 16, margin: "6px 0 10px", flexWrap: "wrap" }}>
        <label className="row-flex" style={{ gap: 6 }}>
          <input type="checkbox" checked={d.accepts_cash} onChange={(e) => set({ accepts_cash: e.target.checked })} />
          Accepte le paiement en espèces
        </label>
        <label className="row-flex" style={{ gap: 6 }}>
          <input type="checkbox" checked={d.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
          Ouvert (visible dans la boutique)
        </label>
      </div>
      <div className="row-flex" style={{ justifyContent: "space-between", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {hasPos
            ? `Position : ${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)} — déplacez le repère vert si besoin.`
            : "Cliquez sur la carte pour placer le point de retrait *"}
        </span>
        <button type="button" className="btn btn-sm" onClick={locate}>
          📍 Ma position actuelle
        </button>
      </div>
      <PickupMap
        points={others}
        height={300}
        pick={{
          value: hasPos ? { lat: d.latitude, lng: d.longitude } : null,
          onPick: (v) => set({ latitude: round(v.lat), longitude: round(v.lng) }),
        }}
      />
    </Modal>
  );
}

function round(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
