"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notify, PROFILE_CHANGED } from "@/lib/account";
import { useToast } from "@/components/ui";
import { Avatar } from "@/components/shop/MessageParts";
import { useProfile } from "./ProfileContext";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Photo de profil cliquable : un clic ouvre un petit menu (changer / retirer).
 * L'image est recadrée au carré côté serveur.
 */
export function AvatarEditor({ name, size = 72 }: { name: string; size?: number }) {
  const { profile, setProfile } = useProfile();
  const { refreshUser } = useAuth();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null); // aperçu local pendant l'envoi

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function done(promise: Promise<Parameters<typeof setProfile>[0]>, ok: string) {
    setBusy(true);
    setMenu(false);
    try {
      setProfile(await promise);
      await refreshUser(); // met à jour l'avatar de la barre du haut
      notify(PROFILE_CHANGED);
      toast.push(ok, "success");
    } catch (e) {
      toast.push(e instanceof ApiError ? e.detail : "Envoi impossible.", "error");
    } finally {
      setBusy(false);
      setPreview(null);
    }
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.push("Image trop volumineuse (10 Mo maximum).", "error");
      return;
    }
    setPreview(URL.createObjectURL(file));
    done(api.uploadAvatar(file), "Photo de profil mise à jour.");
  }

  const hasPhoto = !!profile?.avatar_url;

  return (
    <div className="avatar-edit" ref={box} style={{ width: size, height: size }}>
      <button
        type="button"
        className={"avatar-edit-btn" + (busy ? " busy" : "")}
        onClick={() => (hasPhoto ? setMenu((m) => !m) : input.current?.click())}
        disabled={busy}
        aria-label={hasPhoto ? "Modifier la photo de profil" : "Ajouter une photo de profil"}
        title={hasPhoto ? "Modifier la photo" : "Ajouter une photo"}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="avatar-edit-preview" />
        ) : (
          <Avatar name={name} size={size} src={profile?.avatar_url} />
        )}
        <span className="avatar-edit-cam" aria-hidden="true">
          <CameraIcon />
        </span>
        {busy && <span className="avatar-edit-spin" aria-hidden="true" />}
      </button>
      {menu && (
        <div className="avatar-edit-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => input.current?.click()}>
            Changer la photo
          </button>
          <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => done(api.deleteAvatar(), "Photo de profil retirée.")}
          >
            Retirer la photo
          </button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function CameraIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}
