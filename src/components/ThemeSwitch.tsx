"use client";

import { useTheme, type ThemeMode } from "@/lib/theme";

const OPTIONS: { mode: ThemeMode; label: string; icon: React.ReactNode }[] = [
  {
    mode: "light",
    label: "Clair",
    icon: (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    ),
  },
  {
    mode: "dark",
    label: "Sombre",
    icon: (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    ),
  },
  {
    mode: "system",
    label: "Automatique",
    icon: (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </svg>
    ),
  },
];

/** Sélecteur de thème : clair, sombre ou automatique (suit l'ordinateur / le téléphone). */
export function ThemeSwitch({ withLabels = false, className = "" }: { withLabels?: boolean; className?: string }) {
  const { mode, setMode } = useTheme();
  return (
    <div className={"theme-switch " + className} role="radiogroup" aria-label="Thème">
      {OPTIONS.map((o) => (
        <button
          key={o.mode}
          type="button"
          role="radio"
          aria-checked={mode === o.mode}
          className={"theme-switch-btn" + (mode === o.mode ? " on" : "")}
          onClick={() => setMode(o.mode)}
          title={o.label}
        >
          {o.icon}
          {withLabels ? <span>{o.label}</span> : <span className="sr-only">{o.label}</span>}
        </button>
      ))}
    </div>
  );
}
