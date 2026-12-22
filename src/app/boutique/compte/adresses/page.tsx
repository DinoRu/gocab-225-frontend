"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { notify, PROFILE_CHANGED } from "@/lib/account";
import type { ClientAddress } from "@/lib/types";
import { ConfirmDialog, Loading, useToast } from "@/components/ui";
import { AddressDialog } from "@/components/account/Dialogs";
import { useProfile } from "@/components/account/ProfileContext";
import { AccIcon } from "@/components/account/AccIcon";

export default function AddressesPage() {
  const toast = useToast();
  const { profile } = useProfile();
  const [list, setList] = useState<ClientAddress[] | null>(null);
  const [editing, setEditing] = useState<ClientAddress | "new" | null>(null);
  const [deleting, setDeleting] = useState<ClientAddress | null>(null);

  useEffect(() => {
    api.myAddresses().then(setList).catch(() => setList([]));
  }, []);

  const update = (l: ClientAddress[]) => {
    setList(l);
    notify(PROFILE_CHANGED);
  };

  async function act(fn: () => Promise<ClientAddress[]>, ok?: string) {
    try {
      update(await fn());
      if (ok) toast.push(ok, "success");
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    }
  }

  return (
    <>
      <div className="acc-page-head row-between">
        <div>
          <h1>Adresses de livraison</h1>
          <p>L&apos;adresse par défaut est proposée automatiquement lors de la commande.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          + Nouvelle adresse
        </button>
      </div>

      {!list ? (
        <Loading />
      ) : list.length === 0 ? (
        <div className="card acc-blank">
          <span className="acc-blank-icon"><AccIcon name="pin" /></span>
          <h2>Aucune adresse enregistrée</h2>
          <p className="muted">Ajoutez l&apos;adresse de votre garage ou de votre domicile pour être livré plus vite.</p>
          <button className="btn btn-primary" onClick={() => setEditing("new")}>
            Ajouter une adresse
          </button>
        </div>
      ) : (
        <div className="acc-addr-grid">
          {list.map((a) => (
            <article key={a.id} className={"card acc-addr" + (a.is_default ? " is-default" : "")}>
              <div className="acc-addr-head">
                <span className="acc-addr-label">{a.label}</span>
                {a.is_default && <span className="acc-badge">Par défaut</span>}
              </div>
              <div className="acc-addr-body">
                <strong>{a.recipient}</strong>
                <span>{a.phone}</span>
                <span>{a.area}, {a.city}</span>
                {a.details && <span className="muted">{a.details}</span>}
              </div>
              <div className="acc-veh-actions">
                {!a.is_default && (
                  <button className="btn-link" onClick={() => act(() => api.setDefaultAddress(a.id))}>
                    Définir par défaut
                  </button>
                )}
                <button className="btn-link" onClick={() => setEditing(a)}>Modifier</button>
                <button className="btn-link danger" onClick={() => setDeleting(a)}>Supprimer</button>
              </div>
            </article>
          ))}
          <button className="acc-addr-add" onClick={() => setEditing("new")}>
            <span>+</span>
            Ajouter une adresse
          </button>
        </div>
      )}

      {editing && (
        <AddressDialog
          address={editing === "new" ? null : editing}
          defaultRecipient={profile?.client.contact_name ?? profile?.client.name}
          defaultPhone={profile?.client.phone ?? undefined}
          onClose={() => setEditing(null)}
          onSaved={(l) => {
            setEditing(null);
            update(l);
            toast.push("Adresse enregistrée.", "success");
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Supprimer l'adresse"
          message={`Supprimer l'adresse « ${deleting.label} » ?`}
          onConfirm={() => {
            const id = deleting.id;
            setDeleting(null);
            act(() => api.deleteAddress(id), "Adresse supprimée.");
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
