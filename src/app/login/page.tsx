"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import Link from "next/link";
import { AuthBrandPanel } from "@/components/AuthBrandPanel";

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <AuthBrandPanel />

      {/* Formulaire */}
      <main className="login-form-panel">
        <form className="login-form" onSubmit={submit}>
          <div className="login-form-head">
            <h1>Connexion</h1>
            <p>Accédez à votre compte Kickas.</p>
          </div>

          {error && <div className="login-error">{error}</div>}

          <label className="login-label" htmlFor="login-username">
            Identifiant
          </label>
          <div className="login-input-wrap">
            <span className="login-input-icon" aria-hidden="true">
              {/* icône utilisateur */}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </span>
            <input
              id="login-username"
              className="login-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              autoComplete="username"
              placeholder="dino"
            />
          </div>

          <label className="login-label" htmlFor="login-password">
            Mot de passe
          </label>
          <div className="login-input-wrap">
            <span className="login-input-icon" aria-hidden="true">
              {/* icône cadenas */}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <input
              id="login-password"
              className="login-input"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
            />
            <button
              type="button"
              className="login-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? "Masquer le mot de passe"
                  : "Afficher le mot de passe"
              }
            >
              {showPassword ? "Masquer" : "Afficher"}
            </button>
          </div>

          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? "Connexion…" : "Se connecter"}
          </button>

          <div className="login-alt">
            Nouveau client ? <Link href="/inscription">Créer un compte pour commander</Link>
          </div>
          <div className="login-alt">
            <Link href="/boutique">Voir la boutique sans compte</Link>
          </div>
          <div className="login-legal">
            <Link href="/conditions">Conditions de vente</Link> ·{" "}
            <Link href="/confidentialite">Confidentialité</Link>
          </div>
        </form>
      </main>
    </div>
  );
}
