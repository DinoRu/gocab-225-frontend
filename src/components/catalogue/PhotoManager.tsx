"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { CataloguePhoto } from "@/lib/types";
import { ConfirmDialog, ErrorBox, Modal, useToast } from "@/components/ui";
import { PhotoPlaceholder } from "./shared";
import { PhotoCarousel } from "./PhotoCarousel";

const MAX_PHOTOS = 12; // limite backend par fiche
const MAX_BYTES = 10 * 1024 * 1024; // 10 Mo par fichier (limite backend)

export function PhotoManager({
  itemId,
  photos,
  onChanged,
}: {
  itemId: string;
  photos: CataloguePhoto[];
  onChanged: () => void;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(photos[0]?.id ?? null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<CataloguePhoto | null>(null);
  const [editingCaption, setEditingCaption] = useState<CataloguePhoto | null>(null);
  const [importing, setImporting] = useState(false);

  // Garde une sélection valide quand la liste change (ajout / suppression).
  useEffect(() => {
    if (!photos.some((p) => p.id === selectedId)) setSelectedId(photos[0]?.id ?? null);
  }, [photos, selectedId]);

  const selected = photos.find((p) => p.id === selectedId) ?? null;
  const remaining = MAX_PHOTOS - photos.length;

  async function upload(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      toast.push("Sélectionnez des fichiers image.", "error");
      return;
    }
    const tooBig = files.find((f) => f.size > MAX_BYTES);
    if (tooBig) {
      toast.push(`${tooBig.name} dépasse 10 Mo.`, "error");
      return;
    }
    if (files.length > remaining) {
      toast.push(
        remaining > 0
          ? `Encore ${remaining} photo(s) possible(s) sur cette fiche (${MAX_PHOTOS} max).`
          : `${MAX_PHOTOS} photos maximum par fiche.`,
        "error",
      );
      return;
    }
    setUploading(true);
    try {
      const added = await api.uploadCataloguePhotos(itemId, files);
      toast.push(`${added.length} photo(s) ajoutée(s).`, "success");
      if (added[0]) setSelectedId(added[0].id);
      onChanged();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Envoi impossible.", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function makePrimary(p: CataloguePhoto) {
    setBusy(true);
    try {
      await api.updateCataloguePhoto(itemId, p.id, { is_primary: true });
      toast.push("Photo principale mise à jour.", "success");
      onChanged();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Action impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deleteCataloguePhoto(itemId, deleting.id);
      toast.push("Photo supprimée.", "success");
      setDeleting(null);
      onChanged();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Suppression impossible.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={"cat-gallery card" + (dragOver ? " drag-over" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        if (remaining > 0) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => e.target.files && upload(e.target.files)}
      />

      {selected ? (
        <>
          <PhotoCarousel
            photos={photos}
            index={Math.max(0, photos.findIndex((p) => p.id === selectedId))}
            onIndexChange={(i) => setSelectedId(photos[i]?.id ?? null)}
            alt="Photo de la pièce"
            showCaption={false}
            badge={(p) => (p.is_primary ? <span className="cat-primary-flag">Principale</span> : null)}
            extraThumb={
              remaining > 0 ? (
                <button
                  type="button"
                  className="pc-thumb cat-thumb-add"
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading}
                  title="Ajouter des photos"
                >
                  {uploading ? "…" : "+"}
                </button>
              ) : undefined
            }
          />
          <div className="cat-gallery-bar">
            <div className="cat-gallery-caption">
              {selected.caption || <span className="muted">Sans légende</span>}
              <span className="muted cat-gallery-dim">
                {selected.width}×{selected.height}
                {selected.source === "url" && selected.source_url && (
                  <>
                    {" · "}
                    <a
                      href={selected.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cat-source-link"
                      title={selected.source_url}
                    >
                      source
                    </a>
                  </>
                )}
              </span>
            </div>
            <div className="cat-gallery-actions">
              {!selected.is_primary && (
                <button className="btn-link" onClick={() => makePrimary(selected)} disabled={busy}>
                  Définir principale
                </button>
              )}
              <button className="btn-link" onClick={() => setEditingCaption(selected)} disabled={busy}>
                Légende
              </button>
              <button
                className="btn-link danger"
                onClick={() => setDeleting(selected)}
                disabled={busy}
              >
                Supprimer
              </button>
            </div>
          </div>
        </>
      ) : (
        <button
          type="button"
          className="cat-gallery-empty"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          <PhotoPlaceholder size={36} />
          <span>{uploading ? "Envoi en cours…" : "Ajouter des photos"}</span>
          <span className="muted">Cliquez ou glissez-déposez des images (10 Mo max chacune)</span>
        </button>
      )}

      {remaining > 0 && (
        <div className="cat-gallery-import">
          <button type="button" className="btn-link" onClick={() => setImporting(true)}>
            Importer depuis un lien…
          </button>
        </div>
      )}

      {importing && (
        <ImportUrlDialog
          onClose={() => setImporting(false)}
          onImport={async (url, caption) => {
            const photo = await api.importCataloguePhotoFromUrl(itemId, url, caption);
            toast.push("Photo importée.", "success");
            setSelectedId(photo.id);
            setImporting(false);
            onChanged();
          }}
        />
      )}



      {editingCaption && (
        <CaptionDialog
          photo={editingCaption}
          onClose={() => setEditingCaption(null)}
          onSave={async (caption) => {
            try {
              await api.updateCataloguePhoto(itemId, editingCaption.id, { caption });
              setEditingCaption(null);
              onChanged();
            } catch (e) {
              toast.push(e instanceof ApiError ? e.detail : "Enregistrement impossible.", "error");
            }
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Supprimer la photo"
          message="Cette photo sera définitivement supprimée de la fiche."
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          busy={busy}
        />
      )}
    </div>
  );
}

function CaptionDialog({
  photo,
  onClose,
  onSave,
}: {
  photo: CataloguePhoto;
  onClose: () => void;
  onSave: (caption: string | null) => Promise<void>;
}) {
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await onSave(caption.trim() || null);
    setBusy(false);
  }

  return (
    <Modal
      title="Légende de la photo"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? "…" : "Enregistrer"}
          </button>
        </>
      }
    >
      <div className="field">
        <label>Légende</label>
        <input
          className="input"
          autoFocus
          maxLength={255}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="ex. Vue de face, emballage…"
        />
      </div>
    </Modal>
  );
}

function ImportUrlDialog({
  onClose,
  onImport,
}: {
  onClose: () => void;
  onImport: (url: string, caption: string | null) => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const u = url.trim();
    if (!/^https?:\/\/.+/i.test(u)) {
      setError("Saisissez un lien http(s) direct vers une image.");
      return;
    }
    setBusy(true);
    try {
      await onImport(u, caption.trim() || null);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Import impossible.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Importer une photo depuis un lien"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Import…" : "Importer"}
          </button>
        </>
      }
    >
      {error && <ErrorBox message={error} />}
      <div className="field">
        <label>Lien de l&apos;image</label>
        <input
          className="input"
          autoFocus
          placeholder="https://…/photo.jpg"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      </div>
      <div className="field" style={{ marginTop: 10 }}>
        <label>Légende</label>
        <input
          className="input"
          maxLength={255}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
      </div>
      <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
        L&apos;image est copiée sur nos serveurs : elle reste disponible même si le lien
        d&apos;origine disparaît.
      </p>
    </Modal>
  );
}
