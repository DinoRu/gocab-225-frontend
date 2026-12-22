"use client";

import { useCallback, useEffect, useState } from "react";

/** Choix du thème : clair, sombre, ou réglage de l'ordinateur / du téléphone. */
export type ThemeMode = "system" | "light" | "dark";

export const THEME_KEY = "kickas_theme";
const EVENT = "kickas-theme";

/**
 * Script exécuté dans <head> avant l'affichage : applique le thème enregistré sans flash.
 * Garder synchronisé avec `applyTheme`.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var m=localStorage.getItem("${THEME_KEY}")||"system";var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`;

function readMode(): ThemeMode {
  try {
    const m = localStorage.getItem(THEME_KEY);
    return m === "light" || m === "dark" ? m : "system";
  } catch {
    return "system";
  }
}

function systemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && systemDark());
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

/** Thème courant et changement (mémorisé sur l'appareil, partagé entre les onglets ouverts). */
export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    setModeState(readMode());
    const sync = () => {
      const m = readMode();
      setModeState(m);
      applyTheme(m);
    };
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => readMode() === "system" && applyTheme("system");
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    media.addEventListener("change", onSystem);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
      media.removeEventListener("change", onSystem);
    };
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    try {
      if (m === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, m);
    } catch {
      /* stockage indisponible : le choix vaut pour cette page */
    }
    applyTheme(m);
    setModeState(m);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { mode, setMode };
}
