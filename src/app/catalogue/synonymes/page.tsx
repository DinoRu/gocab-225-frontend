"use client";

import { useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import type { SearchSynonym } from "@/lib/types";
import { ConfirmDialog, EmptyState, ErrorBox, Loading, Modal, useToast } from "@/components/ui";

/** Mots séparés par des virgules ou des retours à la ligne. */
function parseWords(raw: string): string[] {
  return raw
    .split(/[,\n;]+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * Synonymes de la recherche boutique : des groupes de mots équivalents (« disque, disc, disk »).
 * Chercher l'un des mots trouve les pièces qui contiennent n'importe lequel.
 */
export default function SearchSynonymsPage() {
  const toast = useToast();
  const list = useAsync(() => api.searchSynonyms(), []);
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<SearchSynonym | "new" | null>(null);
  const [deleting, setDeleting] = useState<SearchSynonym | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const all = list.data ?? [];
    return q ? all.filter((g) => g.words.some((w) => w.includes(q)) || g.note?.toLowerCase().includes(q)) : all;
  }, [list.data, filter]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deleteSearchSynonym(deleting.id);
      toast.push("Groupe supprimé.", "success");
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Suppression impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Synonymes de la recherche</h1>
          <div className="sub">
            Mots du terrain qui désignent la même pièce. Un client qui cherche « disc » trouve aussi les « disques ».
            Les fautes de frappe, les accents et les mots collés (« parebrise ») sont déjà gérés automatiquement.
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          Nouveau groupe
        </button>
      </div>

      <div className="cr-filters" style={{ alignItems: "center" }}>
        {list.data && (
          <span className="muted" style={{ fontSize: 12.5 }}>
            {list.data.length} groupe{list.data.length > 1 ? "s" : ""}
          </span>
        )}
        <input
          className="input"
          style={{ marginLeft: "auto", maxWidth: 280 }}
          placeholder="Chercher un mot…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Chercher un mot"
        />
      </div>

      {list.error && <ErrorBox message={list.error} />}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mots équivalents</th>
              <th>Note</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.loading && !list.data ? (
              <tr>
                <td colSpan={3}>
                  <Loading />
                </td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td colSpan={3}>
                  <EmptyState
                    message={filter ? "Aucun groupe ne contient ce mot" : "Aucun synonyme"}
                    hint="Ajoutez les mots que vos clients utilisent pour désigner une pièce."
                  />
                </td>
              </tr>
            ) : (
              rows.map((g) => (
                <tr key={g.id}>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {g.words.map((w, i) => (
                        <span key={w} className={"badge" + (i === 0 ? " accent" : "")}>
                          {w}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="muted">{g.note ?? "—"}</td>
                  <td className="actions">
                    <button className="btn btn-sm" onClick={() => setEditing(g)}>
                      Modifier
                    </button>
                    <button className="btn btn-sm" onClick={() => setDeleting(g)}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <SynonymForm
          group={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast.push("Groupe enregistré : la recherche en tient compte tout de suite.", "success");
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Supprimer le groupe"
          message={`Supprimer « ${deleting.words.join(", ")} » ? Ces mots ne seront plus équivalents dans la recherche.`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          busy={busy}
        />
      )}
    </>
  );
}

function SynonymForm({
  group,
  onClose,
  onSaved,
}: {
  group: SearchSynonym | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [words, setWords] = useState(group?.words.join(", ") ?? "");
  const [note, setNote] = useState(group?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseWords(words);

  async function submit() {
    setError(null);
    if (parsed.length < 2) {
      setError("Indiquez au moins deux mots, séparés par des virgules.");
      return;
    }
    setBusy(true);
    try {
      await api.saveSearchSynonym({ words: parsed, note: note.trim() || null }, group?.id);
      onSaved();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={group ? "Modifier le groupe" : "Nouveau groupe de synonymes"}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Enregistrement…" : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="form-grid">
        <div className="field">
          <label>
            Mots équivalents <span className="required">*</span>
          </label>
          <textarea
            className="input"
            rows={3}
            value={words}
            onChange={(e) => setWords(e.target.value)}
            placeholder="rétroviseur, rétro, rétros"
            autoFocus
          />
          <span className="muted" style={{ fontSize: 11 }}>
            Séparés par des virgules. Majuscules, accents, espaces et tirets sont ignorés. Un mot ne peut être que dans
            un seul groupe.
          </span>
        </div>
        <div className="field">
          <label>Note</label>
          <input
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Facultatif : d'où vient ce mot"
            maxLength={200}
          />
        </div>
      </div>
    </Modal>
  );
}
