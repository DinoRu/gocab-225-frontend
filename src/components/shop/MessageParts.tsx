"use client";

import Link from "next/link";
import { apiAssetUrl } from "@/lib/api";
import { formatFCFA } from "@/lib/format";
import type { MessageItemCard } from "@/lib/types";
import { PhotoPlaceholder } from "@/components/catalogue/shared";

/** Pastille ronde avec initiales (couleur stable dérivée du nom). */
export function Avatar({
  name,
  seller,
  size = 36,
  src,
}: {
  name: string;
  seller?: boolean;
  size?: number;
  src?: string | null; // photo de profil, sinon initiales
}) {
  const initials = seller
    ? "SC"
    : name
        .replace(/\(.*?\)/g, "")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]!.toUpperCase())
        .join("") || "?";
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span
      className={"msg-avatar" + (seller ? " seller" : "")}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        ...(seller ? {} : { background: `hsl(${h} 55% 92%)`, color: `hsl(${h} 45% 32%)` }),
      }}
      aria-hidden="true"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={apiAssetUrl(src)} alt="" className="msg-avatar-img" />
      ) : (
        initials
      )}
    </span>
  );
}

/**
 * Carte produit dans la messagerie.
 * - "bubble"  : jointe à un message
 * - "pinned"  : rappel de la pièce concernée en tête de conversation
 * - "compose" : pièce qui sera jointe au prochain message (avec retrait possible)
 */
export function ItemCardView({
  item,
  href,
  variant = "bubble",
  onRemove,
}: {
  item: MessageItemCard;
  href?: string;
  variant?: "bubble" | "pinned" | "compose";
  onRemove?: () => void;
}) {
  const inner = (
    <>
      <span className="mic-img">
        {item.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={apiAssetUrl(item.thumbnail_url)} alt="" />
        ) : (
          <PhotoPlaceholder size={variant === "pinned" ? 16 : 22} />
        )}
      </span>
      <span className="mic-body">
        {variant === "compose" && <span className="mic-kicker">Pièce jointe à votre message</span>}
        <span className="mic-title">{item.designation}</span>
        <span className="mic-ref mono">
          {item.reference}
          {item.manufacturer && <> · {item.manufacturer}</>}
        </span>
        {variant !== "pinned" && (
          <span className="mic-price">
            {item.price_ttc != null ? `${formatFCFA(item.price_ttc)} TTC` : "Prix sur demande"}
          </span>
        )}
      </span>
      {variant === "pinned" && item.price_ttc != null && (
        <span className="mic-price pinned">{formatFCFA(item.price_ttc)}</span>
      )}
      {variant === "bubble" && href && <span className="mic-cta">Voir la fiche →</span>}
    </>
  );

  return (
    <div className={`mic mic-${variant}`}>
      {href && variant !== "compose" ? (
        <Link href={href} className="mic-link">
          {inner}
        </Link>
      ) : (
        <div className="mic-link">{inner}</div>
      )}
      {onRemove && (
        <button type="button" className="mic-remove" aria-label="Retirer la pièce" onClick={onRemove}>
          ×
        </button>
      )}
    </div>
  );
}

export function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}
