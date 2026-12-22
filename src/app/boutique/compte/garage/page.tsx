"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import {
  notify,
  PROFILE_CHANGED,
  VEHICLES_CHANGED,
  vehicleLabel,
  vehicleShopHref,
  vehicleShopLabel,
} from "@/lib/account";
import type { ClientVehicle } from "@/lib/types";
import { ConfirmDialog, Loading, useToast } from "@/components/ui";
import { useMyVehicles } from "@/components/account/useMyVehicles";
import { VehicleDialog } from "@/components/account/Dialogs";
import { AccIcon } from "@/components/account/AccIcon";
import { PhotoCarousel } from "@/components/catalogue/PhotoCarousel";

export default function GaragePage() {
  const toast = useToast();
  const { vehicles } = useMyVehicles();
  const [editing, setEditing] = useState<ClientVehicle | "new" | null>(null);
  const [deleting, setDeleting] = useState<ClientVehicle | null>(null);

  const changed = () => {
    notify(VEHICLES_CHANGED);
    notify(PROFILE_CHANGED);
  };

  async function makeDefault(v: ClientVehicle) {
    try {
      await api.setDefaultVehicle(v.id);
      changed();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    }
  }
  async function remove() {
    if (!deleting) return;
    try {
      await api.deleteVehicle(deleting.id);
      changed();
      toast.push("Véhicule retiré.", "success");
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Suppression impossible.", "error");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <>
      <div className="acc-page-head row-between">
        <div>
          <h1>Mon garage</h1>
          <p>Enregistrez vos véhicules : la compatibilité des pièces est vérifiée automatiquement.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          + Ajouter un véhicule
        </button>
      </div>

      {!vehicles ? (
        <Loading />
      ) : vehicles.length === 0 ? (
        <div className="card acc-blank">
          <span className="acc-blank-icon"><AccIcon name="car" /></span>
          <h2>Aucun véhicule enregistré</h2>
          <p className="muted">
            Ajoutez la marque, le modèle et l&apos;année de votre véhicule pour filtrer le catalogue en
            un clic et savoir immédiatement si une pièce lui convient.
          </p>
          <button className="btn btn-primary" onClick={() => setEditing("new")}>
            Ajouter mon premier véhicule
          </button>
        </div>
      ) : (
        <div className="acc-veh-grid">
          {vehicles.map((v) => (
            <article key={v.id} className={"card acc-veh" + (v.is_default ? " is-default" : "")}>
              {v.photos.length > 0 ? (
                <VehicleCover vehicle={v} />
              ) : (
                <button type="button" className="acc-veh-nophoto" onClick={() => setEditing(v)}>
                  <AccIcon name="car" />
                  <span>Ajouter des photos</span>
                </button>
              )}
              <div className="acc-veh-top">
                <span className="acc-veh-icon"><AccIcon name="car" /></span>
                <div style={{ minWidth: 0 }}>
                  <div className="acc-veh-brand">{v.brand_name}</div>
                  <div className="acc-veh-name">
                    {v.model_name} {v.year && <span className="muted">{v.year}</span>}
                  </div>
                  {v.nickname && <div className="acc-veh-nick">« {v.nickname} »</div>}
                </div>
                <div className="acc-veh-badges">
                  {v.is_default && <span className="acc-badge">Principal</span>}
                  {v.is_custom && (
                    <span className="acc-badge custom" title="Marque ou modèle pas encore référencé dans le catalogue">
                      Hors catalogue
                    </span>
                  )}
                </div>
              </div>
              <dl className="acc-veh-specs">
                <div><dt>Motorisation</dt><dd>{v.engine || "—"}</dd></div>
                <div><dt>Immatriculation</dt><dd className="mono">{v.plate || "—"}</dd></div>
                <div className="full"><dt>N° de châssis</dt><dd className="mono">{v.vin || "—"}</dd></div>
              </dl>
              <Link href={vehicleShopHref(v)} className="btn acc-veh-shop">
                {vehicleShopLabel(v)} →
              </Link>
              <div className="acc-veh-actions">
                {!v.is_default && (
                  <button className="btn-link" onClick={() => makeDefault(v)}>Définir comme principal</button>
                )}
                <button className="btn-link" onClick={() => setEditing(v)}>Modifier</button>
                <button className="btn-link danger" onClick={() => setDeleting(v)}>Retirer</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <VehicleDialog
          vehicle={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            changed();
            toast.push("Véhicule enregistré.", "success");
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Retirer le véhicule"
          message={`Retirer « ${vehicleLabel(deleting)} » de votre garage ?`}
          confirmLabel="Retirer"
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

function VehicleCover({ vehicle }: { vehicle: ClientVehicle }) {
  const [index, setIndex] = useState(0);
  return (
    <div className="acc-veh-cover">
      <PhotoCarousel
        photos={vehicle.photos}
        index={index}
        onIndexChange={setIndex}
        alt={vehicleLabel(vehicle)}
        showThumbs={false}
        showCaption={false}
      />
    </div>
  );
}
