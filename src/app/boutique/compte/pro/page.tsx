"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { notify, PROFILE_CHANGED } from "@/lib/account";
import { formatDate } from "@/lib/format";
import type { ProAccount, ProType } from "@/lib/types";
import { ErrorBox, Loading, useToast } from "@/components/ui";
import { PickupMap } from "@/components/map/PickupMap";
import { ProDocThumb, ProDocUploader } from "@/components/account/ProDocuments";

const PRO_TYPES: { value: ProType; label: string; hint: string }[] = [
  { value: "garage", label: "Garage / atelier", hint: "Mécanique, carrosserie, électricité auto" },
  { value: "fleet_vtc", label: "Flotte VTC", hint: "Yango, Heetch, Uber…" },
  { value: "fleet_taxi", label: "Flotte taxi / wôrô-wôrô", hint: "Taxis compteur, communaux" },
  { value: "company", label: "Entreprise", hint: "Parc de véhicules de service" },
  { value: "reseller", label: "Revendeur", hint: "Magasin de pièces détachées" },
];
const FLEET_TYPES: ProType[] = ["fleet_vtc", "fleet_taxi", "company"];

export default function ProAccountPage() {
  const [pro, setPro] = useState<ProAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    api
      .myProAccount()
      .then(setPro)
      .catch((e) => setError(e instanceof ApiError ? e.detail : "Chargement impossible."));
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!pro) return <Loading />;

  const canRequest = pro.status === "none" || pro.status === "rejected";

  return (
    <>
      <div className="acc-page-head">
        <h1>Compte pro</h1>
        <p>
          Pour les garages, flottes VTC / taxi et entreprises : des prix dégressifs selon les quantités commandées. Chaque
          demande est vérifiée : emplacement du local, pièce d&apos;identité du gérant et photos.
        </p>
      </div>

      <StatusCard pro={pro} />

      <div className="pro-benefits">
        <div className="pro-benefit">
          <strong>Prix par quantité</strong>
          Plus vous commandez une même pièce, plus le prix unitaire baisse — affiché sur chaque fiche.
        </div>
        <div className="pro-benefit">
          <strong>Appliqué automatiquement</strong>
          Le panier calcule votre prix pro selon la quantité, sans code promo.
        </div>
        <div className="pro-benefit">
          <strong>Factures à votre raison sociale</strong>
          Idéal pour la comptabilité de votre garage ou de votre flotte.
        </div>
      </div>

      {canRequest && !editing && (
        <button className="btn btn-primary" onClick={() => setEditing(true)}>
          {pro.status === "rejected" ? "Faire une nouvelle demande" : "Demander un compte pro"}
        </button>
      )}
      {canRequest && editing && (
        <RequestForm
          initial={pro}
          onDocs={setPro}
          onCancel={() => setEditing(false)}
          onDone={(p) => {
            setPro(p);
            setEditing(false);
            notify(PROFILE_CHANGED);
          }}
        />
      )}
    </>
  );
}

function StatusCard({ pro }: { pro: ProAccount }) {
  if (pro.status === "none") return null;
  return (
    <div className={`pro-status ${pro.status}`}>
      <span className="pro-chip">PRO</span>
      <div style={{ fontSize: 13.5 }}>
        {pro.status === "approved" && (
          <>
            <strong>Votre compte pro est actif.</strong> Les prix par quantité s&apos;affichent sur les fiches pièces et
            s&apos;appliquent dans votre <Link href="/boutique/panier">panier</Link>.
          </>
        )}
        {pro.status === "pending" && (
          <>
            <strong>Demande en cours d&apos;examen</strong>
            {pro.requested_at && <> (envoyée le {formatDate(pro.requested_at)})</>}. Vous recevrez la réponse dans vos{" "}
            <Link href="/boutique/messages">messages</Link>.
          </>
        )}
        {pro.status === "rejected" && (
          <>
            <strong>Demande non retenue.</strong>
            {pro.admin_note && <> Motif : {pro.admin_note}</>}
          </>
        )}
        <div className="muted" style={{ marginTop: 4, fontSize: 12.5 }}>
          {pro.type_label}
          {pro.company && <> · {pro.company}</>}
          {pro.fleet_size ? <> · {pro.fleet_size} véhicule{pro.fleet_size > 1 ? "s" : ""}</> : null}
          {pro.city && <> · {pro.city}</>}
        </div>
        {pro.status === "pending" && (pro.address || (pro.documents?.length ?? 0) > 0) && (
          <div className="pro-dossier">
            {pro.address && <div className="muted" style={{ fontSize: 12.5 }}>Local : {pro.address}</div>}
            <div className="prodoc-row">
              {pro.documents?.map((d) => <ProDocThumb key={d.id} doc={d} size={64} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RequestForm({
  initial,
  onDocs,
  onCancel,
  onDone,
}: {
  initial: ProAccount;
  onDocs: (p: ProAccount) => void;
  onCancel: () => void;
  onDone: (p: ProAccount) => void;
}) {
  const toast = useToast();
  const [type, setType] = useState<ProType>(initial.type ?? "garage");
  const [company, setCompany] = useState(initial.company ?? "");
  const [rccm, setRccm] = useState(initial.rccm ?? "");
  const [city, setCity] = useState(initial.city ?? "Abidjan");
  const [fleet, setFleet] = useState(initial.fleet_size ? String(initial.fleet_size) : "");
  const [message, setMessage] = useState("");
  const [address, setAddress] = useState(initial.address ?? "");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(
    initial.latitude != null && initial.longitude != null ? { lat: initial.latitude, lng: initial.longitude } : null,
  );
  const [locating, setLocating] = useState(false);
  const docs = initial.documents ?? [];
  const hasId = docs.some((d) => d.kind === "id_card");
  const hasPremises = docs.some((d) => d.kind === "premises");
  const located = !!pos && address.trim().length >= 5;
  const ready = company.trim().length >= 2 && located && hasId && hasPremises;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFleet = FLEET_TYPES.includes(type);

  function locate() {
    if (!navigator.geolocation) {
      toast.push("Localisation indisponible sur cet appareil : cliquez sur la carte.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setLocating(false);
      },
      () => {
        toast.push("Position refusée ou introuvable : cliquez sur la carte.", "error");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const p = await api.requestProAccount({
        type,
        company: company.trim(),
        rccm: rccm.trim() || null,
        city: city.trim() || null,
        fleet_size: fleet ? Number(fleet) : null,
        message: message.trim() || null,
        address: address.trim(),
        latitude: pos!.lat,
        longitude: pos!.lng,
      });
      toast.push("Demande envoyée : réponse dans vos messages.", "success");
      onDone(p);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Envoi impossible.");
      setBusy(false);
    }
  }

  return (
    <form className="card card-pad" onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {error && <ErrorBox message={error} />}
      <div className="field">
        <label>Votre activité</label>
        <div className="pro-types">
          {PRO_TYPES.map((t) => (
            <label key={t.value} className={"cond-choice" + (type === t.value ? " active" : "")}>
              <input type="radio" name="pro-type" checked={type === t.value} onChange={() => setType(t.value)} />
              <strong>{t.label}</strong>
              <span className="muted">{t.hint}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <div className="field">
          <label htmlFor="pro-company">Raison sociale / nom commercial *</label>
          <input
            id="pro-company"
            className="input"
            required
            minLength={2}
            maxLength={160}
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="ex. Garage Le Bon Mécano"
          />
        </div>
        <div className="field">
          <label htmlFor="pro-rccm">N° RCCM (facultatif)</label>
          <input
            id="pro-rccm"
            className="input mono"
            maxLength={60}
            value={rccm}
            onChange={(e) => setRccm(e.target.value)}
            placeholder="CI-ABJ-2021-B-12345"
          />
        </div>
        <div className="field">
          <label htmlFor="pro-city">Ville / commune</label>
          <input id="pro-city" className="input" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        {isFleet && (
          <div className="field">
            <label htmlFor="pro-fleet">Nombre de véhicules *</label>
            <input
              id="pro-fleet"
              className="input num"
              type="number"
              min={1}
              max={10000}
              required
              value={fleet}
              onChange={(e) => setFleet(e.target.value)}
            />
          </div>
        )}
      </div>
      <fieldset className="pro-step">
        <legend>Emplacement de votre local</legend>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Placez le repère sur votre garage, magasin ou dépôt : nous vérifions qu&apos;il existe bien.
        </p>
        <div className="row-flex" style={{ gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-sm" onClick={locate} disabled={locating}>
            {locating ? "Localisation…" : "📍 Utiliser ma position actuelle"}
          </button>
          <span className="muted" style={{ fontSize: 12.5 }}>
            {pos ? `Repère placé (${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}) : déplacez-le si besoin.` : "ou cliquez sur la carte."}
          </span>
        </div>
        <PickupMap points={[]} pick={{ value: pos, onPick: setPos }} height={260} label="Carte : emplacement de votre local" />
        <div className="field">
          <label htmlFor="pro-address">Adresse et repère *</label>
          <input
            id="pro-address"
            className="input"
            required
            minLength={5}
            maxLength={300}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="ex. Yopougon Siporex, rue principale, à côté de la station Total"
          />
        </div>
      </fieldset>

      <fieldset className="pro-step">
        <legend>Justificatifs</legend>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Visibles uniquement par l&apos;équipe Kickas, pour vérifier votre activité. Jamais publiés.
        </p>
        <ProDocUploader
          kind="id_card"
          title="Pièce d'identité du gérant"
          hint="CNI, passeport ou carte consulaire : recto, et verso si besoin (photo ou PDF)."
          max={2}
          accept="image/*,application/pdf"
          docs={docs}
          onChange={onDocs}
        />
        <ProDocUploader
          kind="premises"
          title={isFleet ? "Photos de la flotte" : "Photos du local"}
          hint={
            isFleet
              ? "Quelques véhicules de la flotte, plaques visibles, ou votre parking / dépôt."
              : "La devanture avec l'enseigne, et l'atelier ou le magasin."
          }
          max={4}
          accept="image/*"
          docs={docs}
          onChange={onDocs}
        />
      </fieldset>

      <div className="field">
        <label htmlFor="pro-msg">Message (facultatif)</label>
        <textarea
          id="pro-msg"
          className="input"
          rows={3}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Marques entretenues, volumes mensuels, besoins particuliers…"
        />
      </div>
      <ul className="pro-checklist" aria-label="Vérification">
        <li className={located ? "ok" : ""}>Emplacement du local</li>
        <li className={hasId ? "ok" : ""}>Pièce d&apos;identité du gérant</li>
        <li className={hasPremises ? "ok" : ""}>{isFleet ? "Photos de la flotte" : "Photos du local"}</li>
      </ul>
      <div className="row-flex" style={{ gap: 8, justifyContent: "flex-end" }}>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Annuler
        </button>
        <button className="btn btn-primary" disabled={busy || !ready}>
          {busy ? "Envoi…" : "Envoyer la demande"}
        </button>
      </div>
    </form>
  );
}
