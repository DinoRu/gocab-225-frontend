"use client";

import { useEffect, useRef } from "react";
import type * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PickupPoint } from "@/lib/types";

// Centre par défaut : Abidjan.
const ABIDJAN: [number, number] = [5.345, -4.024];

type LatLng = { lat: number; lng: number };

/**
 * Carte OpenStreetMap (Leaflet) des points de retrait.
 * - `onSelect` : clic sur un repère → sélection du point.
 * - `pick` (admin) : un clic sur la carte place / déplace le repère du point en cours d'édition.
 */
export function PickupMap({
  points,
  selectedId,
  onSelect,
  pick,
  height = 320,
  className,
  label = "Carte des points de retrait",
}: {
  points: PickupPoint[];
  selectedId?: string | null;
  onSelect?: (p: PickupPoint) => void;
  /** Repère unique ; sans `onPick` il est en lecture seule (non déplaçable). */
  pick?: { value: LatLng | null; onPick?: (v: LatLng) => void };
  height?: number;
  className?: string;
  label?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const libRef = useRef<typeof L | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const pickRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onPickRef = useRef(pick?.onPick);
  onPickRef.current = pick?.onPick;
  const fittedRef = useRef(false);

  // Création de la carte (Leaflet ne fonctionne que dans le navigateur : import dynamique).
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      const lib = (mod.default ?? mod) as typeof L;
      if (cancelled || !boxRef.current || mapRef.current) return;
      libRef.current = lib;
      const map = lib.map(boxRef.current, { scrollWheelZoom: false }).setView(ABIDJAN, 12);
      lib
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(map);
      layerRef.current = lib.layerGroup().addTo(map);
      map.on("click", (e: L.LeafletMouseEvent) => onPickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
      mapRef.current = map;
      draw();
      drawPick();
      // Repère déjà placé à l'ouverture (emplacement enregistré) : centré et zoomé dessus.
      if (pick?.value) map.setView([pick.value.lat, pick.value.lng], 16);
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      fittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function icon(lib: typeof L, kind: "point" | "selected" | "pick" | "off") {
    return lib.divIcon({
      className: "pmap-pin-wrap",
      html: `<span class="pmap-pin pmap-pin-${kind}"></span>`,
      iconSize: [28, 36],
      iconAnchor: [14, 34],
      popupAnchor: [0, -30],
    });
  }

  function draw() {
    const lib = libRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!lib || !map || !layer) return;
    layer.clearLayers();
    for (const p of points) {
      const selected = p.id === selectedId;
      const m = lib
        .marker([p.latitude, p.longitude], {
          icon: icon(lib, selected ? "selected" : p.is_active ? "point" : "off"),
          title: p.name,
          zIndexOffset: selected ? 1000 : 0,
          keyboard: true,
        })
        .addTo(layer);
      m.bindTooltip(p.name, { direction: "top", offset: [0, -30] });
      m.on("click", () => onSelectRef.current?.(p));
    }
    if (!fittedRef.current && points.length > 0) {
      fittedRef.current = true;
      if (points.length === 1) map.setView([points[0].latitude, points[0].longitude], 14);
      else map.fitBounds(lib.latLngBounds(points.map((p) => [p.latitude, p.longitude])), { padding: [30, 30], maxZoom: 14 });
    }
  }

  function drawPick() {
    const lib = libRef.current;
    const map = mapRef.current;
    if (!lib || !map) return;
    const v = pick?.value;
    if (!v) {
      pickRef.current?.remove();
      pickRef.current = null;
      return;
    }
    if (!pickRef.current) {
      pickRef.current = lib
        .marker([v.lat, v.lng], { icon: icon(lib, "pick"), draggable: !!onPickRef.current, zIndexOffset: 2000 })
        .addTo(map);
      pickRef.current.on("dragend", () => {
        const ll = pickRef.current!.getLatLng();
        onPickRef.current?.({ lat: ll.lat, lng: ll.lng });
      });
    } else {
      pickRef.current.setLatLng([v.lat, v.lng]);
    }
    // Position venue d'ailleurs (GPS du téléphone, valeur enregistrée) : on la montre.
    if (!map.getBounds().contains([v.lat, v.lng])) map.setView([v.lat, v.lng], 16);
  }

  useEffect(draw, [points, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(drawPick, [pick?.value?.lat, pick?.value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recentre sur le point sélectionné.
  useEffect(() => {
    const p = points.find((x) => x.id === selectedId);
    if (p && mapRef.current) mapRef.current.panTo([p.latitude, p.longitude]);
  }, [selectedId, points]);

  return (
    <div
      ref={boxRef}
      className={"pmap" + (pick?.onPick ? " pmap-picking" : "") + (className ? " " + className : "")}
      style={{ height }}
      role="application"
      aria-label={label}
    />
  );
}

/** Lien d'itinéraire vers un point de retrait (ouvre l'application de cartes du téléphone). */
export function directionsUrl(p: Pick<PickupPoint, "latitude" | "longitude">): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;
}
