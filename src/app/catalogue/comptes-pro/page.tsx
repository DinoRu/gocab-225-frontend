"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import type { ProAccount } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Modal, useToast } from "@/components/ui";
import { PickupMap } from "@/components/map/PickupMap";
import { ProDocThumb } from "@/components/account/ProDocuments";

type Filter = "pending" | "approved" | "rejected";
const TABS: [Filter, string][] = [
  ["pending", "À examiner"],
  ["approved", "Comptes pro actifs"],
  ["rejected", "Refusées"],
];

/** Demandes de compte pro (garages, flottes) : validation, refus motivé, désactivation. */
export default function ProAccountsAdminPage() {
  const [filter, setFilter] = useState<Filter>("pending");
  const list = useAsync(() => api.adminProAccounts(filter), [filter]);
  const [deciding, setDeciding] = useState<{ pro: ProAccount; status: "approved" | "rejected" | "none" } | null>(null);
  const [reviewing, setReviewing] = useState<ProAccount | null>(null);
  const counts = list.data?.counts;
  const items = list.data?.items ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Comptes pro</h1>
          <div className="sub">
            Garages, flottes VTC / taxi et entreprises : une fois validés, ils voient et paient les prix par quantité
            définis sur chaque fiche pièce.
          </div>
        </div>
      </div>

      <div className="cr-filters">
        {TABS.map(([v, label]) => (
          <button key={v} className={"cr-filter" + (filter === v ? " active" : "")} onClick={() => setFilter(v)}>
            {label}
            {counts && counts[v] > 0 && <> ({counts[v]})</>}
          </button>
        ))}
      </div>

      {list.error && <ErrorBox message={list.error} />}
      <div className="table-wrap">
        {list.loading && !list.data ? (
          <Loading />
        ) : items.length === 0 ? (
          <EmptyState
            message={filter === "pending" ? "Aucune demande en attente" : "Aucun compte"}
            hint="Les clients font leur demande depuis « Mon compte › Compte pro »."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Activité</th>
                <th>Société</th>
                <th>Ville</th>
                <th className="num">Flotte</th>
                <th>Vérification</th>
                <th>{filter === "pending" ? "Demandé le" : "Décision"}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.client?.id}>
                  <td>
                    <strong>{p.client?.name}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {[p.client?.phone, p.client?.email].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td>{p.type_label}</td>
                  <td>
                    {p.company}
                    {p.rccm && <div className="mono muted" style={{ fontSize: 11.5 }}>RCCM {p.rccm}</div>}
                    {p.message && (
                      <div className="muted" style={{ fontSize: 12, maxWidth: 320 }} title={p.message}>
                        « {p.message.length > 90 ? p.message.slice(0, 88) + "…" : p.message} »
                      </div>
                    )}
                  </td>
                  <td>{p.city ?? "—"}</td>
                  <td className="num">{p.fleet_size ?? "—"}</td>
                  <td>
                    <VerifChips pro={p} />
                    <button className="btn btn-sm" style={{ marginTop: 6 }} onClick={() => setReviewing(p)}>
                      Voir le dossier
                    </button>
                  </td>
                  <td>
                    {filter === "pending"
                      ? p.requested_at && formatDate(p.requested_at)
                      : p.reviewed_at && formatDate(p.reviewed_at)}
                    {filter === "rejected" && p.admin_note && (
                      <div className="muted" style={{ fontSize: 12 }}>{p.admin_note}</div>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                    {filter === "pending" && (
                      <>
                        <button className="btn btn-sm" onClick={() => setDeciding({ pro: p, status: "rejected" })}>
                          Refuser
                        </button>{" "}
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => setDeciding({ pro: p, status: "approved" })}
                          disabled={!p.verification?.complete}
                          title={p.verification?.complete ? undefined : "Dossier incomplet"}
                        >
                          Valider
                        </button>
                      </>
                    )}
                    {filter === "approved" && (
                      <button className="btn btn-sm" onClick={() => setDeciding({ pro: p, status: "none" })}>
                        Désactiver
                      </button>
                    )}
                    {filter === "rejected" && (
                      <button
                        className="btn btn-sm"
                        onClick={() => setDeciding({ pro: p, status: "approved" })}
                        disabled={!p.verification?.complete}
                        title={p.verification?.complete ? undefined : "Dossier incomplet"}
                      >
                        Valider quand même
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {reviewing && (
        <ReviewDialog
          pro={reviewing}
          filter={filter}
          onClose={() => setReviewing(null)}
          onDecide={(status) => {
            setReviewing(null);
            setDeciding({ pro: reviewing, status });
          }}
        />
      )}
      {deciding && (
        <DecisionDialog
          pro={deciding.pro}
          status={deciding.status}
          onClose={() => setDeciding(null)}
          onDone={() => {
            setDeciding(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}

function DecisionDialog({
  pro,
  status,
  onClose,
  onDone,
}: {
  pro: ProAccount;
  status: "approved" | "rejected" | "none";
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noteRequired = status === "rejected";
  const title = { approved: "Valider le compte pro", rejected: "Refuser la demande", none: "Désactiver le compte pro" }[status];

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.decideProAccount(pro.client!.id, status, note.trim() || null);
      toast.push(
        status === "approved" ? "Compte pro activé, client prévenu." : status === "rejected" ? "Demande refusée." : "Compte pro désactivé.",
        "success",
      );
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Action impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`${title} — ${pro.client?.name ?? ""}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Retour
          </button>
          <button
            className={"btn " + (status === "approved" ? "btn-primary" : "btn-danger")}
            onClick={submit}
            disabled={busy || (noteRequired && !note.trim())}
          >
            {busy ? "…" : title}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <p style={{ marginTop: 0 }}>
        {status === "approved"
          ? "Le client verra les prix par quantité sur toutes les fiches qui en ont, et son panier les appliquera automatiquement."
          : status === "rejected"
            ? "Le motif est envoyé au client dans sa messagerie ; il pourra refaire une demande."
            : "Le client repasse aux prix publics. Il est prévenu dans sa messagerie."}
      </p>
      <div className="field">
        <label htmlFor="pro-note">{noteRequired ? "Motif du refus *" : "Note (facultatif, envoyée au client)"}</label>
        <input
          id="pro-note"
          className="input"
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          autoFocus
          placeholder={noteRequired ? "ex. Photo de la devanture illisible : merci d'en envoyer une nouvelle" : ""}
        />
      </div>
    </Modal>
  );
}

function VerifChips({ pro }: { pro: ProAccount }) {
  const v = pro.verification;
  if (!v) return <span className="muted">—</span>;
  return (
    <div className="pro-verif">
      <span className={v.location ? "ok" : ""}>{v.location ? "✓" : "✗"} Local</span>
      <span className={v.id_card ? "ok" : ""}>{v.id_card ? "✓" : "✗"} Pièce d&apos;identité</span>
      <span className={v.premises ? "ok" : ""}>
        {v.premises ? "✓" : "✗"} {v.premises || ""} photo{v.premises > 1 ? "s" : ""}
      </span>
    </div>
  );
}

/** Dossier de vérification : emplacement du local sur la carte et justificatifs. */
function ReviewDialog({
  pro,
  filter,
  onClose,
  onDecide,
}: {
  pro: ProAccount;
  filter: Filter;
  onClose: () => void;
  onDecide: (status: "approved" | "rejected" | "none") => void;
}) {
  const docs = pro.documents ?? [];
  const ids = docs.filter((d) => d.kind === "id_card");
  const photos = docs.filter((d) => d.kind === "premises");
  const pos = pro.latitude != null && pro.longitude != null ? { lat: pro.latitude, lng: pro.longitude } : null;
  const complete = !!pro.verification?.complete;

  return (
    <Modal
      wide
      title={`Dossier pro — ${pro.company ?? pro.client?.name ?? ""}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Fermer
          </button>
          {filter === "pending" && (
            <button className="btn btn-danger" onClick={() => onDecide("rejected")}>
              Refuser
            </button>
          )}
          {filter === "approved" ? (
            <button className="btn" onClick={() => onDecide("none")}>
              Désactiver
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => onDecide("approved")} disabled={!complete}>
              Valider le compte pro
            </button>
          )}
        </>
      }
    >
      <div className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        {pro.type_label} · {pro.client?.name}
        {pro.client?.phone && <> · {pro.client.phone}</>}
        {pro.fleet_size ? <> · flotte de {pro.fleet_size} véhicule{pro.fleet_size > 1 ? "s" : ""}</> : null}
        {pro.rccm && <> · RCCM {pro.rccm}</>}
      </div>
      {!complete && (
        <div className="ret-info" style={{ marginBottom: 12 }}>
          Dossier incomplet (demande faite avant la vérification obligatoire, ou justificatifs manquants) : refusez en
          indiquant ce qu&apos;il faut fournir.
        </div>
      )}
      <div className="pro-review">
        <section>
          <h3>Emplacement du local</h3>
          {pos ? (
            <>
              <PickupMap points={[]} pick={{ value: pos }} height={240} label="Carte : emplacement du local" />
              <div style={{ fontSize: 13, marginTop: 8 }}>{pro.address}</div>
              <div className="row-flex" style={{ gap: 12, fontSize: 13, marginTop: 4 }}>
                <a href={`https://www.google.com/maps/search/?api=1&query=${pos.lat},${pos.lng}`} target="_blank" rel="noopener noreferrer">
                  Ouvrir dans Google Maps
                </a>
              </div>
            </>
          ) : (
            <span className="muted">Non renseigné</span>
          )}
        </section>
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <h3>Pièce d&apos;identité du gérant</h3>
            <div className="prodoc-row">
              {ids.length ? ids.map((d) => <ProDocThumb key={d.id} doc={d} admin size={150} />) : <span className="muted">Aucune</span>}
            </div>
          </div>
          <div>
            <h3>Photos du local / de la flotte</h3>
            <div className="prodoc-row">
              {photos.length ? photos.map((d) => <ProDocThumb key={d.id} doc={d} admin size={150} />) : <span className="muted">Aucune</span>}
            </div>
          </div>
          {pro.message && <div className="muted" style={{ fontSize: 13 }}>« {pro.message} »</div>}
        </section>
      </div>
    </Modal>
  );
}
