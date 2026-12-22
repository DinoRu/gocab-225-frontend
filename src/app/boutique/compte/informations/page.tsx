"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { notify, PROFILE_CHANGED } from "@/lib/account";
import { ErrorBox, Loading, useToast } from "@/components/ui";
import { useProfile } from "@/components/account/ProfileContext";
import { AvatarEditor } from "@/components/account/AvatarEditor";

export default function AccountInfoPage() {
  const { profile, setProfile } = useProfile();
  const toast = useToast();
  const [f, setF] = useState({
    company_name: "",
    full_name: "",
    contact_name: "",
    phone: "",
    email: "",
    ncc: "",
    address: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setF({
      company_name: profile.client.name,
      full_name: profile.full_name ?? "",
      contact_name: profile.client.contact_name ?? "",
      phone: profile.client.phone ?? "",
      email: profile.client.email ?? "",
      ncc: profile.client.ncc ?? "",
      address: profile.client.address ?? "",
    });
  }, [profile]);

  if (!profile) return <Loading />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.company_name.trim().length < 2) return setError("Le nom ou la raison sociale est obligatoire.");
    if (f.phone.replace(/\D/g, "").length < 8) return setError("Téléphone invalide.");
    if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setError("E-mail invalide.");
    setBusy(true);
    setError(null);
    try {
      const p = await api.updateProfile({
        company_name: f.company_name.trim(),
        full_name: f.full_name.trim() || null,
        contact_name: f.contact_name.trim() || null,
        phone: f.phone.trim(),
        email: f.email.trim() || null,
        ncc: f.ncc.trim() || null,
        address: f.address.trim() || null,
      });
      setProfile(p);
      notify(PROFILE_CHANGED);
      toast.push("Informations enregistrées.", "success");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="acc-page-head">
        <h1>Mes informations</h1>
        <p>Ces informations figurent sur vos factures et permettent au vendeur de vous contacter.</p>
      </div>
      {error && <ErrorBox message={error} />}

      <section className="card acc-card acc-photo-card">
        <AvatarEditor name={profile.client.name} size={84} />
        <div>
          <h2 className="acc-section-title" style={{ marginBottom: 4 }}>Photo de profil</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Visible par le vendeur dans la messagerie. Cliquez sur la photo pour la changer —
            JPEG, PNG ou HEIC, 10 Mo maximum. Elle est recadrée au carré automatiquement.
          </p>
        </div>
      </section>

      <section className="card acc-card">
        <h2 className="acc-section-title">Identité</h2>
        <div className="form-grid acc-grid-2">
          <div className="field">
            <label>Nom ou raison sociale <span className="required">*</span></label>
            <input className="input" maxLength={200} value={f.company_name} onChange={set("company_name")} />
          </div>
          <div className="field">
            <label>N° de compte contribuable (NCC)</label>
            <input className="input mono" maxLength={50} value={f.ncc} onChange={set("ncc")} placeholder="Pour les professionnels" />
          </div>
          <div className="field">
            <label>Votre nom</label>
            <input className="input" maxLength={120} value={f.full_name} onChange={set("full_name")} placeholder="Affiché dans la messagerie" />
          </div>
          <div className="field">
            <label>Personne à contacter</label>
            <input className="input" maxLength={255} value={f.contact_name} onChange={set("contact_name")} />
          </div>
        </div>
      </section>

      <section className="card acc-card">
        <h2 className="acc-section-title">Coordonnées</h2>
        <div className="form-grid acc-grid-2">
          <div className="field">
            <label>Téléphone <span className="required">*</span></label>
            <input className="input" type="tel" maxLength={50} value={f.phone} onChange={set("phone")} />
          </div>
          <div className="field">
            <label>E-mail</label>
            <input className="input" type="email" maxLength={255} value={f.email} onChange={set("email")} placeholder="Pour recevoir vos factures" />
          </div>
          <div className="field acc-span-2">
            <label>Adresse de facturation</label>
            <input className="input" maxLength={255} value={f.address} onChange={set("address")} placeholder="ex. Abidjan, Yopougon Selmer" />
          </div>
        </div>
      </section>

      <section className="card acc-card acc-readonly">
        <div>
          <div className="acc-ro-label">Identifiant de connexion</div>
          <div className="mono">{profile.username}</div>
        </div>
        <div className="muted" style={{ fontSize: 12.5 }}>
          L&apos;identifiant ne peut pas être modifié. Pour le mot de passe, voir « Sécurité ».
        </div>
      </section>

      <div className="acc-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer les modifications"}
        </button>
      </div>
    </form>
  );
}
