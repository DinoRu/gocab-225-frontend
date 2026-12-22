"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { AuthBrandPanel } from "@/components/AuthBrandPanel";

type Field = "name" | "phone" | "email" | "username" | "password" | "confirm";

/** Inscription publique : crée un compte client (actif immédiatement) pour commander. */
export default function SignupPage() {
  const { register } = useAuth();
  const [form, setForm] = useState<Record<Field, string>>({
    name: "",
    phone: "",
    email: "",
    username: "",
    password: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate(): string | null {
    if (form.name.trim().length < 2) return "Indiquez votre nom ou celui de votre entreprise.";
    if (form.phone.replace(/\D/g, "").length < 8) return "Numéro de téléphone invalide.";
    if (form.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim()))
      return "Adresse e-mail invalide.";
    if (!/^[A-Za-z0-9._@-]{3,50}$/.test(form.username.trim()))
      return "L'identifiant doit faire 3 à 50 caractères (lettres, chiffres, . _ - @), sans espace.";
    if (form.password.length < 8) return "Le mot de passe doit contenir au moins 8 caractères.";
    if (form.password !== form.confirm) return "Les mots de passe ne correspondent pas.";
    if (!accept) return "Veuillez accepter les conditions pour créer votre compte.";
    return null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await register({
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        username: form.username.trim(),
        password: form.password,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Inscription impossible.");
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <AuthBrandPanel
        title="Pièces détachées en ligne"
        desc="Créez votre compte client pour commander vos pièces, suivre vos livraisons et échanger avec nos conseillers."
      />

      <main className="login-form-panel">
        <form className="login-form signup-form" onSubmit={submit} noValidate>
          <div className="login-form-head">
            <h1>Créer un compte client</h1>
            <p>Gratuit et immédiat : commandez dès la création de votre compte.</p>
          </div>

          {error && <div className="login-error">{error}</div>}

          <label className="login-label" htmlFor="su-name">
            Nom ou entreprise <span className="required">*</span>
          </label>
          <input
            id="su-name"
            className="login-input signup-input"
            value={form.name}
            onChange={set("name")}
            maxLength={200}
            autoComplete="organization"
            placeholder="ex. Garage Kouassi"
            autoFocus
          />

          <div className="signup-row">
            <div>
              <label className="login-label" htmlFor="su-phone">
                Téléphone <span className="required">*</span>
              </label>
              <input
                id="su-phone"
                className="login-input signup-input"
                type="tel"
                value={form.phone}
                onChange={set("phone")}
                maxLength={50}
                autoComplete="tel"
                placeholder="07 00 00 00 00"
              />
            </div>
            <div>
              <label className="login-label" htmlFor="su-email">
                E-mail <span className="muted">(facultatif)</span>
              </label>
              <input
                id="su-email"
                className="login-input signup-input"
                type="email"
                value={form.email}
                onChange={set("email")}
                maxLength={255}
                autoComplete="email"
                placeholder="vous@exemple.com"
              />
            </div>
          </div>

          <label className="login-label" htmlFor="su-username">
            Identifiant de connexion <span className="required">*</span>
          </label>
          <input
            id="su-username"
            className="login-input signup-input"
            value={form.username}
            onChange={set("username")}
            maxLength={50}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="ex. garage.kouassi"
          />

          <div className="signup-row">
            <div>
              <label className="login-label" htmlFor="su-password">
                Mot de passe <span className="required">*</span>
              </label>
              <input
                id="su-password"
                className="login-input signup-input"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={set("password")}
                autoComplete="new-password"
                placeholder="8 caractères minimum"
              />
            </div>
            <div>
              <label className="login-label" htmlFor="su-confirm">
                Confirmation <span className="required">*</span>
              </label>
              <input
                id="su-confirm"
                className="login-input signup-input"
                type={showPassword ? "text" : "password"}
                value={form.confirm}
                onChange={set("confirm")}
                autoComplete="new-password"
                placeholder="••••••••"
              />
            </div>
          </div>
          <label className="signup-check">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
            />
            Afficher les mots de passe
          </label>

          <label className="signup-check">
            <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
            <span>
              J&apos;accepte les{" "}
              <Link href="/conditions" target="_blank">
                conditions générales de vente
              </Link>{" "}
              et l&apos;utilisation de mes coordonnées décrite dans la{" "}
              <Link href="/confidentialite" target="_blank">
                politique de confidentialité
              </Link>
              .
            </span>
          </label>

          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? "Création du compte…" : "Créer mon compte"}
          </button>

          <div className="login-alt">
            Déjà un compte ? <Link href="/login">Se connecter</Link>
          </div>
        </form>
      </main>
    </div>
  );
}
