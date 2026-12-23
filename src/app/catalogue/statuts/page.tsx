"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ApiError, apiAssetUrl } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { formatDateTime, parseApiDate } from "@/lib/shop";
import { useAsync } from "@/lib/useAsync";
import type { AdminStatus, StatusAction } from "@/lib/types";
import { PartPicker, videoSeconds, type Part } from "@/components/catalogue/PartPicker";
import { ConfirmDialog, EmptyState, ErrorBox, Loading, Modal, useToast } from "@/components/ui";

const PHASES: Record<AdminStatus["phase"], string> = { active: "En ligne", scheduled: "Programmé", expired: "Terminé" };
const ACTIONS: Record<StatusAction, string> = {
  product: "Voir la pièce",
  cart: "Ajouter au panier",
  chat: "Discuter avec l'équipe",
  none: "Aucun bouton",
};
const MAX_SECONDS = 30;
const HOUR = 3600 * 1000;

/** Statuts : photos et courtes vidéos en bulle sur l'accueil de l'application et du site. */
export default function StatusesPage() {
  const toast = useToast();
  const list = useAsync(() => api.adminStatuses(), []);
  const [phase, setPhase] = useState<"" | AdminStatus["phase"]>("");
  const [editing, setEditing] = useState<AdminStatus | "new" | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "stop" | "delete"; status: AdminStatus } | null>(null);
  const [busy, setBusy] = useState(false);

  const all = list.data ?? [];
  const rows = phase ? all.filter((s) => s.phase === phase) : all;

  async function run() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === "stop") await api.stopStatus(confirm.status.id);
      else await api.deleteStatus(confirm.status.id);
      toast.push(confirm.kind === "stop" ? "Statut retiré de la boutique." : "Statut supprimé.", "success");
      setConfirm(null);
      list.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Statuts</h1>
          <div className="sub">
            Photos et courtes vidéos en bulle, en haut de l&apos;accueil de l&apos;application et du site. Elles
            disparaissent seules à la date choisie.
          </div>
          {!FEATURES.statuses && (
            <div className="sub" role="note">
              <strong>Masqués pour l&apos;instant :</strong> les clients ne voient pas ces statuts, même en ligne.
            </div>
          )}
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          Nouveau statut
        </button>
      </div>

      <div className="cr-filters" style={{ alignItems: "center" }}>
        <select
          className="select"
          value={phase}
          onChange={(e) => setPhase(e.target.value as typeof phase)}
          aria-label="Filtrer les statuts"
        >
          <option value="">Tous ({all.length})</option>
          {(Object.keys(PHASES) as AdminStatus["phase"][]).map((p) => (
            <option key={p} value={p}>
              {PHASES[p]} ({all.filter((s) => s.phase === p).length})
            </option>
          ))}
        </select>
        <span className="muted" style={{ fontSize: 12 }}>
          Vues, clics et partages : clients différents. Commandes : la pièce du statut, commandée dans les 7 jours après
          un clic.
        </span>
      </div>

      {list.error && <ErrorBox message={list.error} />}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th />
              <th>Statut</th>
              <th>Affichage</th>
              <th className="num">Vues</th>
              <th className="num">Clics</th>
              <th className="num">Partages</th>
              <th className="num">Commandes</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.loading && !list.data ? (
              <tr>
                <td colSpan={8}>
                  <Loading />
                </td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td colSpan={8}>
                  <EmptyState
                    message={phase ? "Aucun statut dans cette catégorie" : "Aucun statut"}
                    hint="Publiez une promotion, un arrivage ou un conseil : vos clients le voient en ouvrant la boutique."
                  />
                </td>
              </tr>
            ) : (
              rows.map((s) => (
                <tr key={s.id}>
                  <td>
                    <a href={apiAssetUrl(s.media_url)} target="_blank" rel="noopener noreferrer" title="Ouvrir le média">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="sta-thumb" src={apiAssetUrl(s.thumbnail_url)} alt={`Aperçu de ${s.title}`} />
                    </a>
                  </td>
                  <td>
                    <strong>{s.title}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {s.media_type === "video" ? `Vidéo de ${Math.round((s.duration_ms ?? 0) / 1000)} s` : "Photo"} ·{" "}
                      {ACTIONS[s.action]}
                      {s.item && ` · ${s.item.designation}`}
                    </div>
                    {s.item && !s.item.is_published && (
                      <div style={{ fontSize: 12, color: "var(--danger)" }}>Pièce dépubliée : elle n&apos;est plus montrée.</div>
                    )}
                  </td>
                  <td>
                    <span className={"badge" + (s.phase === "active" ? " accent" : "")}>{PHASES[s.phase]}</span>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {formatDateTime(s.starts_at)} → {formatDateTime(s.ends_at)}
                    </div>
                  </td>
                  <td className="num">{s.stats.views}</td>
                  <td className="num">
                    {s.stats.clicks}
                    {s.stats.views > 0 && (
                      <span className="muted"> ({Math.round((s.stats.clicks / s.stats.views) * 100)}&nbsp;%)</span>
                    )}
                  </td>
                  <td className="num">{s.stats.shares}</td>
                  <td className="num">{s.stats.orders}</td>
                  <td className="actions">
                    <button className="btn btn-sm" onClick={() => setEditing(s)}>
                      Modifier
                    </button>
                    {s.phase === "active" && (
                      <button className="btn btn-sm" onClick={() => setConfirm({ kind: "stop", status: s })}>
                        Retirer
                      </button>
                    )}
                    <button className="btn btn-sm" onClick={() => setConfirm({ kind: "delete", status: s })}>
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
        <StatusForm
          status={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            toast.push(
              saved.phase === "active"
                ? "Le statut est en ligne."
                : saved.phase === "scheduled"
                  ? `Statut programmé pour le ${formatDateTime(saved.starts_at)}.`
                  : "Statut enregistré : sa date de fin est passée, il n'est pas affiché.",
              "success",
            );
            list.reload();
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.kind === "stop" ? "Retirer le statut" : "Supprimer le statut"}
          message={
            confirm.kind === "stop"
              ? `Retirer « ${confirm.status.title} » de la boutique maintenant ? Ses chiffres restent visibles ici.`
              : `Supprimer « ${confirm.status.title} », son média et ses chiffres ? C'est définitif.`
          }
          onConfirm={run}
          onCancel={() => setConfirm(null)}
          busy={busy}
        />
      )}
    </>
  );
}

/** Date → valeur d'un champ `datetime-local`, à l'heure de l'ordinateur. */
function toLocalInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function StatusForm({
  status,
  onClose,
  onSaved,
}: {
  status: AdminStatus | null;
  onClose: () => void;
  onSaved: (s: AdminStatus) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(status?.title ?? "");
  const [caption, setCaption] = useState(status?.caption ?? "");
  const [action, setAction] = useState<StatusAction>(status?.action ?? "product");
  const [part, setPart] = useState<Part | null>(status?.item ?? null);
  const [startMode, setStartMode] = useState<"now" | "date">(status ? "date" : "now");
  const [startAt, setStartAt] = useState(() => toLocalInput(status ? parseApiDate(status.starts_at) : new Date()));
  const [duration, setDuration] = useState(status ? "date" : "24");
  const [endAt, setEndAt] = useState(() =>
    toLocalInput(status ? parseApiDate(status.ends_at) : new Date(Date.now() + 24 * HOUR)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const localUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (localUrl && URL.revokeObjectURL(localUrl)), [localUrl]);
  const isVideo = file ? file.type.startsWith("video/") : status?.media_type === "video";
  const previewUrl = localUrl ?? (status ? apiAssetUrl(status.media_url) : null);

  async function pick(f: File | null) {
    setError(null);
    if (f?.type.startsWith("video/")) {
      const url = URL.createObjectURL(f);
      const seconds = await videoSeconds(url);
      URL.revokeObjectURL(url);
      if (seconds && seconds > MAX_SECONDS + 1) {
        setError(`Cette vidéo dure ${Math.round(seconds)} s : ${MAX_SECONDS} secondes maximum. Coupez-la avant de l'envoyer.`);
        return;
      }
    }
    setFile(f);
  }

  async function submit() {
    setError(null);
    if (!status && !file) return setError("Choisissez une photo ou une vidéo.");
    if (!title.trim()) return setError("Donnez un titre : il s'affiche sous la bulle.");
    if ((action === "product" || action === "cart") && !part) return setError("Choisissez la pièce vers laquelle mène le bouton.");
    const start = startMode === "now" ? new Date() : new Date(startAt);
    const end = duration === "date" ? new Date(endAt) : new Date(start.getTime() + Number(duration) * HOUR);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return setError("Date incomplète.");
    if (end <= start) return setError("La fin doit être après le début.");
    // Tout de suite pour 24 h : le serveur compte à partir de la mise en ligne réelle.
    const auto = !status && startMode === "now" && duration === "24";
    const body = {
      title: title.trim(),
      caption: caption.trim() || null,
      action,
      item_id: action === "none" ? null : (part?.id ?? null),
      starts_at: auto ? null : start.toISOString(),
      ends_at: auto ? null : end.toISOString(),
    };
    setBusy(true);
    try {
      onSaved(status ? await api.updateStatus(status.id, body) : await api.createStatus(body, file as File));
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title={status ? "Modifier le statut" : "Nouveau statut"}
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy
              ? file && isVideo
                ? "Envoi et compression…"
                : "Enregistrement…"
              : status
                ? "Enregistrer"
                : startMode === "now"
                  ? "Publier"
                  : "Programmer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="sta-form">
        <div>
          <div className="sta-preview">
            {!previewUrl ? (
              <div className="sta-preview-empty">Aperçu du statut</div>
            ) : isVideo ? (
              <video src={previewUrl} controls muted playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Aperçu" />
            )}
            {previewUrl && !isVideo && (
              <div className="sta-preview-text">
                {caption}
                {action !== "none" && <span>{ACTIONS[action]}</span>}
              </div>
            )}
          </div>
        </div>
        <div className="sta-fields">
          {!status && (
            <div className="field">
              <label htmlFor="sta-file">
                Photo ou vidéo <span className="required">*</span>
              </label>
              <input
                id="sta-file"
                className="input"
                type="file"
                accept="image/*,video/*"
                onChange={(e) => pick(e.target.files?.[0] ?? null)}
              />
              <span className="muted" style={{ fontSize: 11 }}>
                En hauteur de préférence (9:16). Vidéo : {MAX_SECONDS} s au plus, compressée automatiquement pour le
                mobile.
              </span>
            </div>
          )}
          <div className="field">
            <label htmlFor="sta-title">
              Titre <span className="required">*</span>
            </label>
            <input
              id="sta-title"
              className="input"
              value={title}
              maxLength={40}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Promo freinage"
            />
          </div>
          <div className="field">
            <label htmlFor="sta-caption">Texte sur le statut</label>
            <textarea
              id="sta-caption"
              className="input"
              rows={2}
              value={caption}
              maxLength={300}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Plaquettes Toyota arrivées ce matin."
            />
          </div>
          <div className="field">
            <label htmlFor="sta-action">Bouton</label>
            <select
              id="sta-action"
              className="select"
              value={action}
              onChange={(e) => setAction(e.target.value as StatusAction)}
            >
              {(Object.keys(ACTIONS) as StatusAction[]).map((a) => (
                <option key={a} value={a}>
                  {ACTIONS[a]}
                </option>
              ))}
            </select>
          </div>
          {action !== "none" && <PartPicker value={part} onChange={setPart} optional={action === "chat"} />}
          <div className="sta-row">
            <div className="field">
              <label htmlFor="sta-start">Début</label>
              <select
                id="sta-start"
                className="select"
                value={startMode}
                onChange={(e) => setStartMode(e.target.value as "now" | "date")}
              >
                <option value="now">Tout de suite</option>
                <option value="date">À une date</option>
              </select>
              {startMode === "date" && (
                <input
                  className="input"
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  aria-label="Date de début"
                />
              )}
            </div>
            <div className="field">
              <label htmlFor="sta-end">Durée</label>
              <select id="sta-end" className="select" value={duration} onChange={(e) => setDuration(e.target.value)}>
                <option value="24">24 heures</option>
                <option value="72">3 jours</option>
                <option value="168">7 jours</option>
                <option value="date">Jusqu&apos;à une date</option>
              </select>
              {duration === "date" && (
                <input
                  className="input"
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  aria-label="Date de fin"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
