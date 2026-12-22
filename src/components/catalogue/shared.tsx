"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import type { CrossRefKind, VehicleBrand, VehicleModel } from "@/lib/types";

export const XREF_KIND_LABELS: Record<CrossRefKind, string> = {
  oem: "Origine (OEM)",
  aftermarket: "Adaptable",
  equivalent: "Équivalent",
};

export const XREF_KINDS: CrossRefKind[] = ["oem", "aftermarket", "equivalent"];

// Plage d'années lisible : « 2015 – 2020 », « depuis 2015 », « jusqu'à 2020 ».
export function formatYears(from: number | null, to: number | null): string {
  if (from && to) return from === to ? String(from) : `${from} – ${to}`;
  if (from) return `depuis ${from}`;
  if (to) return `jusqu'à ${to}`;
  return "Toutes années";
}

// Marques + modèles de véhicules, chargés une fois et regroupés par marque.
export function useVehicles() {
  const brands = useAsync(() => api.listBrands({ limit: 500 }), []);
  const models = useAsync(() => api.listModels({ limit: 2000 }), []);

  const byBrand = useMemo(() => {
    const map = new Map<string, VehicleModel[]>();
    for (const m of models.data?.items ?? []) {
      const list = map.get(m.brand_id) ?? [];
      list.push(m);
      map.set(m.brand_id, list);
    }
    map.forEach((list) => list.sort((a, b) => a.name.localeCompare(b.name)));
    return map;
  }, [models.data]);

  const sortedBrands: VehicleBrand[] = useMemo(
    () => [...(brands.data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [brands.data],
  );

  const brandOfModel = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of models.data?.items ?? []) map.set(m.id, m.brand_id);
    return map;
  }, [models.data]);

  return {
    brands: sortedBrands,
    modelsOf: (brandId: string) => byBrand.get(brandId) ?? [],
    brandOfModel: (modelId: string) => brandOfModel.get(modelId) ?? "",
    loading: brands.loading || models.loading,
    error: brands.error || models.error,
    reload: () => {
      brands.reload();
      models.reload();
    },
  };
}

export function PhotoPlaceholder({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}
