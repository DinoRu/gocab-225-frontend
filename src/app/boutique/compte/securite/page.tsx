"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ErrorBox, useToast } from "@/components/ui";
import { useProfile } from "@/components/account/ProfileContext";

function strength(p: string): { score: number; label: string } {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  const labels = ["Trop court", "Faible", "Moyen", "Bon", "Très bon", "Excellent"];
  return { score: s, label: labels[s] };
}

export default function SecurityPage() {
  const toast = useToast();
  const { profile } = useProfile();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const st = strength(next);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
    if (next !== confirm) return setError("Les deux mots de passe ne correspondent pas.");
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.push("Mot de passe modifié. Vos autres appareils ont été déconnectés.", "success");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="acc-page-head">
        <h1>Sécurité</h1>
        <p>Protégez l&apos;accès à votre compte et à vos commandes.</p>
      </div>

      <form className="card acc-card" onSubmit={submit} style={{ maxWidth: 560 }}>
        <h2 className="acc-section-title">Changer le mot de passe</h2>
        {error && <ErrorBox message={error} />}
        <div className="field">
          <label>Mot de passe actuel</label>
          <input className="input" type={show ? "text" : "password"} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="field">
          <label>Nouveau mot de passe</label>
          <input className="input" type={show ? "text" : "password"} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="8 caractères minimum" />
          {next && (
            <div className="acc-strength">
              <div className="acc-strength-bar">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className={i <= st.score ? `on s${st.score}` : ""} />
                ))}
              </div>
              <span>{st.label}</span>
            </div>
          )}
        </div>
        <div className="field">
          <label>Confirmation</label>
          <input className="input" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <label className="acc-check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Afficher les mots de passe
        </label>
        <div className="acc-actions" style={{ marginTop: 8 }}>
          <button className="btn btn-primary" type="submit" disabled={busy || !current || !next}>
            {busy ? "…" : "Modifier le mot de passe"}
          </button>
        </div>
      </form>

      <section className="card acc-card" style={{ maxWidth: 560 }}>
        <h2 className="acc-section-title">Conseils</h2>
        <ul className="acc-tips">
          <li>Utilisez un mot de passe que vous n&apos;utilisez nulle part ailleurs.</li>
          <li>Après un changement, les sessions ouvertes sur vos autres appareils sont fermées.</li>
          <li>
            Identifiant de connexion : <span className="mono">{profile?.username ?? "…"}</span>
          </li>
        </ul>
      </section>
    </>
  );
}
