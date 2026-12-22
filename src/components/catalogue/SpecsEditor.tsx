"use client";

import type { CatalogueSpec } from "@/lib/types";

export interface SpecRow extends CatalogueSpec {
  key: number;
}

let seq = 0;
export const newSpecRow = (s: Partial<CatalogueSpec> = {}): SpecRow => ({
  key: ++seq,
  label: s.label ?? "",
  value: s.value ?? "",
});

// Libellés fréquents proposés en saisie (le champ reste libre).
const COMMON_LABELS = [
  "Position", "Côté", "Diamètre", "Diamètre extérieur", "Diamètre intérieur", "Épaisseur",
  "Épaisseur mini", "Largeur", "Hauteur", "Longueur", "Poids", "Matériau", "Couleur",
  "Tension", "Puissance", "Intensité", "Capacité", "Nombre de dents", "Nombre de trous",
  "Filetage", "Type de montage", "Type de culot", "Viscosité", "Norme", "Garantie",
  "Contenu du kit", "Origine",
];

/** Éditeur de caractéristiques techniques (libellé / valeur), réordonnables. */
export function SpecsEditor({
  rows,
  onChange,
}: {
  rows: SpecRow[];
  onChange: (rows: SpecRow[]) => void;
}) {
  const patch = (key: number, p: Partial<SpecRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = rows.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <>
      {rows.length > 0 && (
        <div className="spec-edit">
          {rows.map((r, i) => (
            <div key={r.key} className="spec-edit-row">
              <input
                className="input"
                list="spec-labels"
                placeholder="Caractéristique (ex. Diamètre)"
                value={r.label}
                maxLength={80}
                onChange={(e) => patch(r.key, { label: e.target.value })}
              />
              <input
                className="input"
                placeholder="Valeur (ex. 280 mm)"
                value={r.value}
                maxLength={255}
                onChange={(e) => patch(r.key, { value: e.target.value })}
              />
              <div className="spec-edit-actions">
                <button type="button" className="btn-icon" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑
                </button>
                <button type="button" className="btn-icon" aria-label="Descendre" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                  ↓
                </button>
                <button
                  type="button"
                  className="cat-row-remove"
                  aria-label="Supprimer la caractéristique"
                  onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <datalist id="spec-labels">
        {COMMON_LABELS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      {rows.length === 0 && (
        <div className="muted" style={{ fontSize: 13 }}>
          Aucune caractéristique. Ajoutez par exemple position, dimensions, matériau, tension…
        </div>
      )}
    </>
  );
}

/** Tableau de caractéristiques en lecture (fiche admin et boutique). */
export function SpecsTable({ specs }: { specs: CatalogueSpec[] }) {
  return (
    <table className="spec-table">
      <tbody>
        {specs.map((s) => (
          <tr key={s.label}>
            <th>{s.label}</th>
            <td>{s.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
