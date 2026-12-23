"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ApiError, apiAssetUrl } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/useAsync";
import type { AdminVideo } from "@/lib/types";
import { PartPicker, videoSeconds, type Part } from "@/components/catalogue/PartPicker";
import { ConfirmDialog, EmptyState, ErrorBox, Loading, Modal, useToast } from "@/components/ui";

const MAX_SECONDS = 60;
const pct = (n: number, total: number) => (total ? ` (${Math.round((n / total) * 100)}\u00a0%)` : "");

/** Vidéos : fil vertical plein écran de l'application et du site. */
export default function VideosPage() {
  const toast = useToast();
  const list = useAsync(() => api.adminVideos(), []);
  const [editing, setEditing] = useState<AdminVideo | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminVideo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const rows = list.data ?? [];

  async function run(id: string, action: () => Promise<unknown>, done: string) {
    setBusy(id);
    try {
      await action();
      toast.push(done, "success");
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setBusy(null);
    }
  }

  const toggle = (v: AdminVideo) =>
    run(
      v.id,
      () =>
        api.updateVideo(v.id, {
          title: v.title,
          caption: v.caption,
          item_id: v.item?.id ?? null,
          is_published: !v.is_published,
        }),
      v.is_published ? "Vidéo retirée de la boutique." : "La vidéo est en ligne.",
    );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Vidéos</h1>
          <div className="sub">
            Vidéos plein écran que les clients font défiler, dans l&apos;application et sur le site. Elles restent en
            ligne jusqu&apos;à ce que vous les retiriez.
          </div>
          {!FEATURES.videos && (
            <div className="sub" role="note">
              <strong>Masquées pour l&apos;instant :</strong> les clients ne voient pas ces vidéos, même publiées.
            </div>
          )}
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          Nouvelle vidéo
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>
        Chiffres en clients différents. Vue : au moins 2 secondes. Commandes : la pièce de la vidéo, commandée dans les 7
        jours après un clic.
      </p>

      {list.error && <ErrorBox message={list.error} />}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th />
              <th>Vidéo</th>
              <th>État</th>
              <th className="num">Vues</th>
              <th className="num">Jusqu&apos;au bout</th>
              <th className="num">J&apos;aime</th>
              <th className="num">Clics</th>
              <th className="num">Partages</th>
              <th className="num">Commandes</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.loading && !list.data ? (
              <tr>
                <td colSpan={10}>
                  <Loading />
                </td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td colSpan={10}>
                  <EmptyState
                    message="Aucune vidéo"
                    hint="Filmez un conseil, un montage ou un arrivage avec votre téléphone, tenu en hauteur."
                  />
                </td>
              </tr>
            ) : (
              rows.map((v) => (
                <tr key={v.id}>
                  <td>
                    <a href={apiAssetUrl(v.media_url)} target="_blank" rel="noopener noreferrer" title="Ouvrir la vidéo">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="sta-thumb" src={apiAssetUrl(v.thumbnail_url)} alt={`Aperçu de ${v.title}`} />
                    </a>
                  </td>
                  <td style={{ minWidth: 220 }}>
                    <strong>{v.title}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {Math.round(v.duration_ms / 1000)} s · {v.item ? v.item.designation : "Sans pièce"}
                    </div>
                    {v.item && !v.item.is_published && (
                      <div style={{ fontSize: 12, color: "var(--danger)" }}>Pièce dépubliée : elle n&apos;est plus montrée.</div>
                    )}
                  </td>
                  <td>
                    <span className={"badge" + (v.is_published ? " accent" : "")}>{v.is_published ? "En ligne" : "Masquée"}</span>
                    {v.published_at && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        Publiée le {formatDateTime(v.published_at)}
                      </div>
                    )}
                  </td>
                  <td className="num">{v.stats.views}</td>
                  <td className="num">
                    {v.stats.completed}
                    <span className="muted">{pct(v.stats.completed, v.stats.views)}</span>
                  </td>
                  <td className="num">{v.stats.likes}</td>
                  <td className="num">
                    {v.stats.clicks}
                    <span className="muted">{pct(v.stats.clicks, v.stats.views)}</span>
                  </td>
                  <td className="num">{v.stats.shares}</td>
                  <td className="num">{v.stats.orders}</td>
                  <td className="actions">
                    <button className="btn btn-sm" onClick={() => setEditing(v)}>
                      Modifier
                    </button>
                    <button className="btn btn-sm" onClick={() => toggle(v)} disabled={busy === v.id}>
                      {v.is_published ? "Retirer" : "Publier"}
                    </button>
                    <button className="btn btn-sm" onClick={() => setDeleting(v)}>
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
        <VideoForm
          video={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            toast.push(saved.is_published ? "La vidéo est en ligne." : "Vidéo enregistrée, masquée aux clients.", "success");
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Supprimer la vidéo"
          message={`Supprimer « ${deleting.title} », ses j'aime et ses chiffres ? C'est définitif. « Retirer » la masque sans rien effacer.`}
          onConfirm={() => run(deleting.id, () => api.deleteVideo(deleting.id), "Vidéo supprimée.")}
          onCancel={() => setDeleting(null)}
          busy={busy === deleting.id}
        />
      )}
    </>
  );
}

function VideoForm({
  video,
  onClose,
  onSaved,
}: {
  video: AdminVideo | null;
  onClose: () => void;
  onSaved: (v: AdminVideo) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(video?.title ?? "");
  const [caption, setCaption] = useState(video?.caption ?? "");
  const [part, setPart] = useState<Part | null>(video?.item ?? null);
  const [published, setPublished] = useState(video?.is_published ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const localUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (localUrl && URL.revokeObjectURL(localUrl)), [localUrl]);
  const previewUrl = localUrl ?? (video ? apiAssetUrl(video.media_url) : null);

  async function pick(f: File | null) {
    setError(null);
    setFile(null);
    if (!f) return;
    const url = URL.createObjectURL(f);
    const seconds = await videoSeconds(url);
    URL.revokeObjectURL(url);
    if (seconds && seconds > MAX_SECONDS + 1) {
      setError(`Cette vidéo dure ${Math.round(seconds)} s : ${MAX_SECONDS} secondes maximum. Coupez-la avant de l'envoyer.`);
      return;
    }
    setFile(f);
  }

  async function submit() {
    setError(null);
    if (!video && !file) return setError("Choisissez une vidéo.");
    if (!title.trim()) return setError("Donnez un titre à la vidéo.");
    const body = {
      title: title.trim(),
      caption: caption.trim() || null,
      item_id: part?.id ?? null,
      is_published: published,
    };
    setBusy(true);
    try {
      onSaved(video ? await api.updateVideo(video.id, body) : await api.createVideo(body, file as File));
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Enregistrement impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title={video ? "Modifier la vidéo" : "Nouvelle vidéo"}
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? (file ? "Envoi et compression…" : "Enregistrement…") : !video && published ? "Publier" : "Enregistrer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="sta-form">
        <div className="sta-preview">
          {previewUrl ? (
            <video src={previewUrl} controls muted playsInline />
          ) : (
            <div className="sta-preview-empty">Aperçu de la vidéo</div>
          )}
        </div>
        <div className="sta-fields">
          {!video && (
            <div className="field">
              <label htmlFor="vid-file">
                Vidéo <span className="required">*</span>
              </label>
              <input
                id="vid-file"
                className="input"
                type="file"
                accept="video/*"
                onChange={(e) => pick(e.target.files?.[0] ?? null)}
              />
              <span className="muted" style={{ fontSize: 11 }}>
                Filmée en hauteur (9:16), {MAX_SECONDS} s au plus. Gardez les textes au centre : les bords sont rognés sur
                certains téléphones. La vidéo est compressée automatiquement.
              </span>
            </div>
          )}
          <div className="field">
            <label htmlFor="vid-title">
              Titre <span className="required">*</span>
            </label>
            <input
              id="vid-title"
              className="input"
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Vos plaquettes crient ? Voici pourquoi"
            />
          </div>
          <div className="field">
            <label htmlFor="vid-caption">Texte</label>
            <textarea
              id="vid-caption"
              className="input"
              rows={3}
              value={caption}
              maxLength={500}
              onChange={(e) => setCaption(e.target.value)}
            />
          </div>
          <PartPicker value={part} onChange={setPart} optional />
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
            Visible par les clients
          </label>
        </div>
      </div>
    </Modal>
  );
}
