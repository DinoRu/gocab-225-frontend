"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, apiAssetUrl } from "@/lib/api";
import type {
  ClientAddress,
  ClientAddressInput,
  ClientVehicle,
  ClientVehicleInput,
  VehicleOption,
  VehiclePhoto,
} from "@/lib/types";
import { ErrorBox, Modal, useToast } from "@/components/ui";
import { CameraIcon } from "./AvatarEditor";

const MAX_VEHICLE_PHOTOS = 6;
const OTHER = "__other__"; // option « pas dans la liste » des menus marque / modèle
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";

type PendingPhoto = { key: string; file: File; preview: string };

// Communes d'Abidjan proposées en saisie (le champ reste libre).
const ABIDJAN_AREAS = [
  "Abobo", "Adjamé", "Anyama", "Attécoubé", "Bingerville", "Cocody", "Cocody Angré",
  "Cocody Riviera", "Koumassi", "Marcory", "Marcory Zone 4", "Plateau", "Port-Bouët",
  "Songon", "Treichville", "Yopougon",
];

export function VehicleDialog({
  vehicle,
  onClose,
  onSaved,
}: {
  vehicle?: ClientVehicle | null;
  onClose: () => void;
  onSaved: (list: ClientVehicle[]) => void;
}) {
  const [options, setOptions] = useState<VehicleOption[] | null>(null);
  const [brandId, setBrandId] = useState(vehicle?.brand_id ?? "");
  const [modelId, setModelId] = useState(vehicle?.vehicle_model_id ?? "");
  // Saisie libre quand la marque (« brand ») ou seulement le modèle (« model ») n'est pas listé.
  const [custom, setCustom] = useState<"brand" | "model" | null>(vehicle?.is_custom ? "brand" : null);
  const [customBrand, setCustomBrand] = useState(vehicle?.is_custom ? vehicle.brand_name ?? "" : "");
  const [customModel, setCustomModel] = useState(vehicle?.is_custom ? vehicle.model_name : "");
  const [year, setYear] = useState(vehicle?.year ? String(vehicle.year) : "");
  const [engine, setEngine] = useState(vehicle?.engine ?? "");
  const [plate, setPlate] = useState(vehicle?.plate ?? "");
  const [vin, setVin] = useState(vehicle?.vin ?? "");
  const [nickname, setNickname] = useState(vehicle?.nickname ?? "");
  const [isDefault, setIsDefault] = useState(vehicle?.is_default ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Photos : celles déjà enregistrées (moins celles retirées) + les nouvelles, envoyées à l'enregistrement.
  const [kept, setKept] = useState<VehiclePhoto[]>(vehicle?.photos ?? []);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const photoCount = kept.length + pending.length;

  useEffect(
    () => () => pending.forEach((p) => URL.revokeObjectURL(p.preview)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function addFiles(list: FileList | null) {
    if (!list) return;
    const room = MAX_VEHICLE_PHOTOS - photoCount;
    const files = Array.from(list).filter((f) => f.size <= 10 * 1024 * 1024);
    if (files.length < list.length) setError("Certaines images dépassent 10 Mo et ont été ignorées.");
    if (files.length > room) setError(`${MAX_VEHICLE_PHOTOS} photos maximum par véhicule.`);
    setPending((p) => [
      ...p,
      ...files.slice(0, Math.max(room, 0)).map((file) => ({
        key: `${file.name}-${file.size}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);
  }

  useEffect(() => {
    api.vehicleOptions().then(setOptions).catch(() => setOptions([]));
  }, []);
  const models = useMemo(() => options?.find((b) => b.id === brandId)?.models ?? [], [options, brandId]);

  const brandName = options?.find((b) => b.id === brandId)?.name ?? "";

  async function submit() {
    const freeBrand = custom === "brand" ? customBrand.trim() : custom === "model" ? brandName : "";
    if (custom) {
      if (!freeBrand) return setError("Indiquez la marque du véhicule.");
      if (!customModel.trim()) return setError("Indiquez le modèle du véhicule.");
    } else if (!modelId) return setError("Choisissez la marque et le modèle.");
    const y = year.trim() ? Number(year) : null;
    if (y !== null && (!Number.isInteger(y) || y < 1950 || y > 2100)) return setError("Année invalide.");
    setBusy(true);
    setError(null);
    const body: ClientVehicleInput = {
      vehicle_model_id: custom ? null : modelId,
      custom_brand: custom ? freeBrand : null,
      custom_model: custom ? customModel.trim() : null,
      year: y,
      engine: engine.trim() || null,
      plate: plate.trim() || null,
      vin: vin.trim() || null,
      nickname: nickname.trim() || null,
      is_default: isDefault,
    };
    let list: ClientVehicle[];
    try {
      list = await api.saveVehicle(body, vehicle?.id);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
      setBusy(false);
      return;
    }
    // Véhicule créé : le plus récent de la liste renvoyée.
    const vid =
      vehicle?.id ??
      [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.id;
    try {
      if (vid) {
        const removed = (vehicle?.photos ?? []).filter((p) => !kept.some((k) => k.id === p.id));
        for (const p of removed) list = await api.deleteVehiclePhoto(vid, p.id);
        if (pending.length) list = await api.uploadVehiclePhotos(vid, pending.map((p) => p.file));
      }
    } catch (e) {
      toast.push(
        "Véhicule enregistré, mais les photos n'ont pas pu être envoyées : " +
          (e instanceof ApiError ? e.detail : "erreur réseau."),
        "error",
      );
    }
    onSaved(list);
  }

  return (
    <Modal
      title={vehicle ? "Modifier le véhicule" : "Ajouter un véhicule"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? (pending.length ? "Envoi des photos…" : "…") : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="form-grid acc-grid-2">
        <div className="field">
          <label>
            Marque <span className="required">*</span>
          </label>
          {custom === "brand" ? (
            <input
              className="input"
              autoFocus
              maxLength={80}
              placeholder="ex. Changan, Geely…"
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
            />
          ) : (
            <select
              className="select"
              value={brandId}
              onChange={(e) => {
                if (e.target.value === OTHER) {
                  setCustom("brand");
                  setCustomBrand("");
                  setCustomModel("");
                  return;
                }
                setBrandId(e.target.value);
                setModelId("");
                if (custom === "model") setCustom(null);
              }}
              disabled={!options}
            >
              <option value="">{options ? "Choisir…" : "Chargement…"}</option>
              {options?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
              {options && <option value={OTHER}>＋ Ma marque n&apos;est pas dans la liste</option>}
            </select>
          )}
        </div>
        <div className="field">
          <label>
            Modèle <span className="required">*</span>
          </label>
          {custom ? (
            <input
              className="input"
              autoFocus={custom === "model"}
              maxLength={80}
              placeholder="ex. Alsvin, Coolray…"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
            />
          ) : (
            <select
              className="select"
              value={modelId}
              onChange={(e) => {
                if (e.target.value === OTHER) {
                  setCustom("model");
                  setCustomModel("");
                  return;
                }
                setModelId(e.target.value);
              }}
              disabled={!brandId}
            >
              <option value="">Choisir…</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
              <option value={OTHER}>＋ Mon modèle n&apos;est pas dans la liste</option>
            </select>
          )}
        </div>
        {custom && (
          <div className="acc-span-2 veh-custom-note">
            <span>
              Véhicule hors catalogue : la compatibilité des pièces ne pourra pas être vérifiée
              automatiquement, mais le vendeur pourra vous conseiller via la messagerie.
            </span>
            <button
              type="button"
              className="btn-link"
              onClick={() => {
                setCustom(null);
                if (custom === "brand") setBrandId("");
                setModelId("");
              }}
            >
              ← Choisir dans la liste
            </button>
          </div>
        )}
        <div className="field">
          <label>Année</label>
          <input className="input" inputMode="numeric" maxLength={4} placeholder="ex. 2018" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="field">
          <label>Motorisation</label>
          <input className="input" maxLength={80} placeholder="ex. 1.6 essence" value={engine} onChange={(e) => setEngine(e.target.value)} />
        </div>
        <div className="field">
          <label>Immatriculation</label>
          <input className="input mono" maxLength={20} placeholder="ex. 1234 AB 01" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} />
        </div>
        <div className="field">
          <label>N° de châssis (VIN)</label>
          <input className="input mono" maxLength={30} placeholder="17 caractères" value={vin} onChange={(e) => setVin(e.target.value.toUpperCase())} />
        </div>
        <div className="field acc-span-2">
          <label>Surnom</label>
          <input className="input" maxLength={60} placeholder="ex. Taxi n°3, Voiture de Madame…" value={nickname} onChange={(e) => setNickname(e.target.value)} />
        </div>
      </div>
      <div className="field veh-photos-field">
        <label>
          Photos <span className="muted" style={{ fontWeight: 400 }}>(facultatif · {photoCount}/{MAX_VEHICLE_PHOTOS})</span>
        </label>
        <div className="veh-photos">
          {kept.map((p) => (
            <div key={p.id} className="veh-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={apiAssetUrl(p.thumbnail_url)} alt="" />
              <button
                type="button"
                className="veh-photo-x"
                aria-label="Retirer la photo"
                onClick={() => setKept((k) => k.filter((x) => x.id !== p.id))}
              >
                ×
              </button>
            </div>
          ))}
          {pending.map((p) => (
            <div key={p.key} className="veh-photo is-new">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="" />
              <span className="veh-photo-new">Nouvelle</span>
              <button
                type="button"
                className="veh-photo-x"
                aria-label="Retirer la photo"
                onClick={() => {
                  URL.revokeObjectURL(p.preview);
                  setPending((list) => list.filter((x) => x.key !== p.key));
                }}
              >
                ×
              </button>
            </div>
          ))}
          {photoCount < MAX_VEHICLE_PHOTOS && (
            <button type="button" className="veh-photo-add" onClick={() => fileInput.current?.click()}>
              <CameraIcon size={20} />
              <span>Ajouter</span>
            </button>
          )}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept={PHOTO_ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="muted" style={{ fontSize: 12, margin: "6px 0 0" }}>
          Une photo de la voiture, de la plaque constructeur ou de la pièce à remplacer aide le vendeur
          à vous conseiller.
        </p>
      </div>
      <label className="acc-check">
        <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
        Véhicule principal (présélectionné pour vérifier la compatibilité des pièces)
      </label>
      <p className="muted" style={{ fontSize: 12.5, marginBottom: 0 }}>
        Le n° de châssis aide le vendeur à identifier la pièce exacte pour votre véhicule.
      </p>
    </Modal>
  );
}

export function AddressDialog({
  address,
  defaultRecipient,
  defaultPhone,
  onClose,
  onSaved,
}: {
  address?: ClientAddress | null;
  defaultRecipient?: string;
  defaultPhone?: string;
  onClose: () => void;
  onSaved: (list: ClientAddress[]) => void;
}) {
  const [f, setF] = useState<ClientAddressInput>({
    label: address?.label ?? "",
    recipient: address?.recipient ?? defaultRecipient ?? "",
    phone: address?.phone ?? defaultPhone ?? "",
    city: address?.city ?? "Abidjan",
    area: address?.area ?? "",
    details: address?.details ?? "",
    is_default: address?.is_default ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof ClientAddressInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit() {
    if (!f.label.trim()) return setError("Donnez un nom à cette adresse (ex. Garage, Domicile).");
    if (f.recipient.trim().length < 2) return setError("Indiquez le destinataire.");
    if (f.phone.replace(/\D/g, "").length < 8) return setError("Téléphone invalide.");
    if (f.area.trim().length < 2) return setError("Indiquez la commune ou le quartier.");
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.saveAddress({ ...f, details: f.details?.trim() || null }, address?.id));
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={address ? "Modifier l'adresse" : "Nouvelle adresse de livraison"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "…" : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="acc-chips" style={{ marginBottom: 12 }}>
        {["Garage", "Atelier", "Domicile", "Bureau"].map((l) => (
          <button
            key={l}
            type="button"
            className={"acc-chip" + (f.label === l ? " active" : "")}
            onClick={() => setF((x) => ({ ...x, label: l }))}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="form-grid acc-grid-2">
        <div className="field">
          <label>
            Nom de l&apos;adresse <span className="required">*</span>
          </label>
          <input className="input" maxLength={60} value={f.label} onChange={set("label")} placeholder="ex. Garage" />
        </div>
        <div className="field">
          <label>
            Destinataire <span className="required">*</span>
          </label>
          <input className="input" maxLength={120} value={f.recipient} onChange={set("recipient")} />
        </div>
        <div className="field">
          <label>
            Téléphone <span className="required">*</span>
          </label>
          <input className="input" type="tel" maxLength={50} value={f.phone} onChange={set("phone")} />
        </div>
        <div className="field">
          <label>
            Ville <span className="required">*</span>
          </label>
          <input className="input" maxLength={80} value={f.city} onChange={set("city")} />
        </div>
        <div className="field acc-span-2">
          <label>
            Commune / quartier <span className="required">*</span>
          </label>
          <input className="input" list="acc-areas" maxLength={120} value={f.area} onChange={set("area")} placeholder="ex. Yopougon, Selmer" />
          <datalist id="acc-areas">
            {ABIDJAN_AREAS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </div>
        <div className="field acc-span-2">
          <label>Précisions (rue, repère…)</label>
          <input className="input" maxLength={255} value={f.details ?? ""} onChange={set("details")} placeholder="ex. Face à la pharmacie, portail bleu" />
        </div>
      </div>
      <label className="acc-check">
        <input type="checkbox" checked={!!f.is_default} onChange={(e) => setF((x) => ({ ...x, is_default: e.target.checked }))} />
        Adresse de livraison par défaut
      </label>
    </Modal>
  );
}
