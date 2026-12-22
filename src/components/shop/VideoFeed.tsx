"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, apiAssetUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import type { ShopVideo, VideoEventKind } from "@/lib/types";
import { rememberReturn } from "@/lib/returnTo";
import { useCart } from "./CartContext";

/** « Économie de données » activée sur le téléphone : la vidéo attend un appui. */
function dataSaver(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return c?.saveData === true;
}

function sizeLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb < 1 ? `${Math.ceil(bytes / 1024)} Ko` : `${mb.toFixed(1).replace(".", ",")} Mo`;
}

/**
 * Fil de vidéos plein écran, à faire défiler vers le haut. Clic : pause ; double-clic : j'aime ;
 * flèches haut / bas, espace, M (son) et Échap au clavier.
 */
export function VideoFeed({ firstId }: { firstId?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<ShopVideo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const cursor = useRef<{ since: string; next: number | null } | null>(null);
  const loading = useRef(false);
  const sent = useRef(new Set<string>());
  const scroller = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (restart = false) => {
      if (loading.current) return;
      const at = restart ? null : cursor.current;
      if (at && at.next === null) return;
      loading.current = true;
      setError(null);
      try {
        const page = await api.videoFeed({ since: at?.since, offset: at?.next ?? 0, first: restart ? undefined : firstId });
        cursor.current = { since: page.since, next: page.next_offset };
        if (!at) sent.current.clear();
        setItems((prev) => {
          const kept = at ? (prev ?? []) : [];
          return [...kept, ...page.items.filter((v) => !kept.some((k) => k.id === v.id))];
        });
        if (restart) {
          setIndex(0);
          scroller.current?.scrollTo({ top: 0, behavior: "instant" });
        }
      } catch (e) {
        setError(e instanceof ApiError ? e.detail : "Chargement impossible.");
      } finally {
        loading.current = false;
      }
    },
    [firstId],
  );

  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (items && index >= items.length - 3) void load();
  }, [index, items, load]);

  // Vidéo affichée : celle qui occupe la majeure partie de l'écran.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          setIndex(Number((e.target as HTMLElement).dataset.index));
          setPaused(false);
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  const go = useCallback((step: number) => {
    const root = scroller.current;
    root?.scrollBy({ top: step * root.clientHeight, behavior: "smooth" });
  }, []);
  const close = useCallback(() => {
    // Ouvert depuis un lien : rien derrière, on va à la boutique.
    if (window.history.length > 1 && !firstId) router.back();
    else router.push("/boutique");
  }, [router, firstId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowDown") go(1);
      else if (e.key === "ArrowUp") go(-1);
      else if (e.key === "m") setMuted((m) => !m);
      else if (e.key === " " && !(e.target as HTMLElement).closest("a, button")) setPaused((p) => !p);
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [close, go]);

  /** Une mesure par vidéo et par ouverture : la lecture tourne en boucle. */
  const record = useCallback((id: string, kind: VideoEventKind) => {
    const key = `${id}:${kind}`;
    if (sent.current.has(key)) return;
    sent.current.add(key);
    api.recordVideoEvent(id, kind).catch(() => {});
  }, []);

  const like = useCallback(async (video: ShopVideo, liked: boolean) => {
    if (video.liked === liked) return;
    const set = (l: boolean, n: number) =>
      setItems((list) => list && list.map((v) => (v.id === video.id ? { ...v, liked: l, like_count: n } : v)));
    set(liked, Math.max(0, video.like_count + (liked ? 1 : -1)));
    try {
      const res = await api.likeVideo(video.id, liked);
      set(res.liked, res.like_count);
    } catch {
      set(video.liked, video.like_count);
    }
  }, []);

  const count = items?.length ?? 0;
  return (
    <div className="vf" role="dialog" aria-modal="true" aria-label="Vidéos">
      <button type="button" className="vf-close" onClick={close} aria-label="Fermer les vidéos">
        <Icon d="M19 12H5m7-7-7 7 7 7" />
        <span>Vidéos</span>
      </button>
      {!items?.length ? (
        <div className="vf-msg">
          {error ? (
            <>
              <p>{error}</p>
              <button type="button" className="vf-cta" onClick={() => load()}>
                Réessayer
              </button>
            </>
          ) : items ? (
            <>
              <p>Pas encore de vidéo. Revenez bientôt.</p>
              <Link href="/boutique" className="vf-cta">
                Voir la boutique
              </Link>
            </>
          ) : (
            <span className="vf-spin" aria-label="Chargement" />
          )}
        </div>
      ) : (
        <div className="vf-scroll" ref={scroller} tabIndex={-1}>
          {items.map((v, i) => (
            <Slide
              key={v.id}
              video={v}
              index={i}
              active={i === index}
              near={Math.abs(i - index) <= 1}
              muted={muted}
              paused={paused}
              setMuted={setMuted}
              setPaused={setPaused}
              onLike={like}
              record={record}
            />
          ))}
          <section className="vf-slide" data-index={count}>
            <div className="vf-stage vf-msg">
              {error ? (
                <>
                  <p>{error}</p>
                  <button type="button" className="vf-cta" onClick={() => load()}>
                    Réessayer
                  </button>
                </>
              ) : cursor.current?.next != null ? (
                <span className="vf-spin" aria-label="Chargement" />
              ) : (
                <>
                  <p>Vous avez tout vu !</p>
                  <button type="button" className="vf-cta" onClick={() => load(true)}>
                    Revoir depuis le début
                  </button>
                  <Link href="/boutique">Voir la boutique</Link>
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {count > 0 && (
        <div className="vf-arrows">
          <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Vidéo précédente">
            <Icon d="m6 15 6-6 6 6" />
          </button>
          <button type="button" onClick={() => go(1)} disabled={index >= count} aria-label="Vidéo suivante">
            <Icon d="m6 9 6 6 6-6" />
          </button>
        </div>
      )}
    </div>
  );
}

function Slide({
  video: v,
  index,
  active,
  near,
  muted,
  paused,
  setMuted,
  setPaused,
  onLike,
  record,
}: {
  video: ShopVideo;
  index: number;
  active: boolean;
  near: boolean;
  muted: boolean;
  paused: boolean;
  setMuted: (f: boolean | ((m: boolean) => boolean)) => void;
  setPaused: (f: boolean | ((p: boolean) => boolean)) => void;
  onLike: (v: ShopVideo, liked: boolean) => void;
  record: (id: string, kind: VideoEventKind) => void;
}) {
  const router = useRouter();
  const { isClient, isGuest } = useAuth();
  const { enabled: canBuy, add } = useCart();
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLElement>(null);
  const click = useRef<ReturnType<typeof setTimeout>>();
  /** Vidéo en attente d'un appui (économie de données, ou lecture refusée par le navigateur). */
  const [blocked, setBlocked] = useState(() => dataSaver());
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [heart, setHeart] = useState<{ x: number; y: number; n: number } | null>(null);
  const p = v.product;
  const cover = v.height / v.width >= 1.5;

  useEffect(() => {
    const el = video.current;
    if (!el || blocked) return;
    if (!active) {
      el.pause();
      if (el.currentTime) el.currentTime = 0;
      return;
    }
    if (paused) {
      el.pause();
      return;
    }
    // Son refusé (page ouverte par un lien) : on relance en muet.
    el.play().catch((e: DOMException) => {
      if (e.name !== "NotAllowedError") return;
      if (el.muted) return setBlocked(true);
      el.muted = true;
      setMuted(true);
      el.play().catch(() => setBlocked(true));
    });
  }, [active, near, paused, blocked, failed, setMuted]);

  useEffect(() => () => clearTimeout(click.current), []);

  function onTime() {
    const el = video.current;
    if (!el?.duration) return;
    if (bar.current) bar.current.style.width = `${(el.currentTime / el.duration) * 100}%`;
    if (!active) return;
    // Vue : deux secondes à l'écran, pas un simple passage.
    if (el.currentTime >= 2) record(v.id, "view");
    if (el.currentTime >= el.duration - 0.6) record(v.id, "complete");
  }

  /** Double-clic : j'aime (jamais l'inverse). Le clic simple attend de savoir s'il est seul. */
  function onClick(e: React.MouseEvent<HTMLButtonElement>) {
    clearTimeout(click.current);
    if (e.detail >= 2) {
      if (!isClient) return;
      const box = e.currentTarget.getBoundingClientRect();
      setHeart((h) => ({ x: e.clientX - box.left, y: e.clientY - box.top, n: (h?.n ?? 0) + 1 }));
      onLike(v, true);
      return;
    }
    click.current = setTimeout(() => setPaused((x) => !x), e.detail === 0 ? 0 : 240);
  }

  async function share() {
    const url = `${window.location.origin}/boutique/videos/${v.id}`;
    const text = [v.title, p && `${p.designation} — ${formatFCFA(p.price_ttc)}`].filter(Boolean).join("\n");
    try {
      if (navigator.share) await navigator.share({ title: v.title, text, url });
      else window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener");
      record(v.id, "share");
    } catch {
      /* partage annulé */
    }
  }

  return (
    <section className="vf-slide" data-index={index} aria-label={v.title}>
      <div className="vf-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {!cover && near && <img className="vf-back" src={apiAssetUrl(v.poster_url)} alt="" />}
        {near && (
          <video
            ref={video}
            className={"vf-media" + (cover ? " cover" : "")}
            src={blocked || failed ? undefined : apiAssetUrl(v.media_url)}
            poster={apiAssetUrl(v.poster_url)}
            muted={muted}
            loop
            playsInline
            preload="auto"
            onTimeUpdate={onTime}
            onError={() => !blocked && setFailed(true)}
          />
        )}
        <div className="vf-shade" />
        <button
          type="button"
          className="vf-tap"
          onClick={onClick}
          tabIndex={active ? 0 : -1}
          aria-label={paused ? "Reprendre la vidéo" : "Mettre la vidéo en pause"}
        >
          {active && paused && !blocked && !failed && <span className="vf-paused">▶</span>}
          {heart && (
            <span key={heart.n} className="vf-heart" style={{ left: heart.x, top: heart.y }} aria-hidden="true">
              ♥
            </span>
          )}
        </button>
        {(blocked || failed) && (
          <button
            type="button"
            className="vf-play"
            onClick={() => {
              setBlocked(false);
              setFailed(false);
              setPaused(false);
            }}
          >
            {failed ? "↻ Réessayer" : `▶ Lire la vidéo · ${sizeLabel(v.size_bytes)}`}
          </button>
        )}

        <div className="vf-foot">
          <div className="vf-info">
            <div className={"vf-text" + (open ? " open" : "")}>
              <strong>{v.title}</strong>
              {v.caption && (
                <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
                  {v.caption}
                </button>
              )}
            </div>
            <div className="vf-rail">
              {(isClient || isGuest) && (
                <button
                  type="button"
                  className={v.liked ? "liked" : ""}
                  onClick={() => {
                    if (isClient) return onLike(v, !v.liked);
                    rememberReturn(`/boutique/videos/${v.id}`);
                    router.push("/login");
                  }}
                  aria-pressed={v.liked}
                  aria-label={`J'aime (${v.like_count})`}
                >
                  <Icon d="M12 21s-7.5-4.6-9.6-9.3C.9 8 3 4.5 6.6 4.5c2.2 0 4 1.2 5.4 3.2 1.4-2 3.2-3.2 5.4-3.2 3.6 0 5.7 3.5 4.2 7.2C19.5 16.4 12 21 12 21z" fill={v.liked} />
                  <span>{v.like_count || "J'aime"}</span>
                </button>
              )}
              {(isClient || isGuest) && (
                <Link
                  href={p ? `/boutique/messages?produit=${p.id}` : "/boutique/messages"}
                  onClick={() => record(v.id, "click")}
                >
                  <Icon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  <span>Question</span>
                </Link>
              )}
              <button type="button" onClick={share}>
                <Icon d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" />
                <span>Partager</span>
              </button>
              <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Activer le son" : "Couper le son"}>
                <Icon d={"M11 5 6 9H3v6h3l5 4z" + (muted ? "M16 9l5 6m0-6-5 6" : "M15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11")} />
                <span>Son</span>
              </button>
            </div>
          </div>
          {p && (
            <div className="vf-part">
              <Link href={`/boutique/produits/${p.id}`} onClick={() => record(v.id, "click")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.thumbnail_url && <img src={apiAssetUrl(p.thumbnail_url)} alt="" />}
                <span>
                  {v.for_my_vehicle && <em>Pour votre véhicule</em>}
                  <span>{p.designation}</span>
                  <b>{formatFCFA(p.price_ttc)}</b>
                </span>
              </Link>
              {canBuy && p.orderable && (
                <button
                  type="button"
                  disabled={adding}
                  onClick={async () => {
                    record(v.id, "click");
                    setAdding(true);
                    await add(p.id);
                    setAdding(false);
                  }}
                >
                  {p.stock_quantity > 0 ? "Ajouter" : "Pré-commander"}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="vf-bar" aria-hidden="true">
          <i ref={bar} />
        </div>
      </div>
    </section>
  );
}

function Icon({ d, fill = false }: { d: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={fill ? { fill: "currentColor" } : undefined}>
      <path d={d} />
    </svg>
  );
}
