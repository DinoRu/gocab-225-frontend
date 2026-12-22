"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { VEHICLES_CHANGED } from "@/lib/account";
import type { ClientVehicle } from "@/lib/types";

/** Véhicules du client (« Mon garage »), rechargés quand ils changent ailleurs dans l'app. */
export function useMyVehicles(): { vehicles: ClientVehicle[] | null; reload: () => void } {
  const { isClient } = useAuth();
  const [vehicles, setVehicles] = useState<ClientVehicle[] | null>(null);

  const reload = useCallback(() => {
    if (!isClient) {
      setVehicles([]);
      return;
    }
    api.myVehicles().then(setVehicles).catch(() => setVehicles([]));
  }, [isClient]);

  useEffect(() => {
    reload();
    window.addEventListener(VEHICLES_CHANGED, reload);
    return () => window.removeEventListener(VEHICLES_CHANGED, reload);
  }, [reload]);

  return { vehicles, reload };
}
