"use client";
import { useEffect, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { fetchMoments, request } from "@/lib/api/scrolls";
import { readFreshSession, readSession } from "@/lib/auth/session";
import { normalizedAssetURL } from "@/lib/media/urls";
import { parsePinURL } from "@/lib/post/linkPin";
import { PinPostFrame } from "@/components/post/PinPostFrame";
import { isPodcastPin, PodcastPinPlayer } from "@/components/post/PodcastPinPlayer";
import { usePlayer } from "@/components/player/PlayerProvider";
import type { ScrollsMoment } from "@/lib/types/scrolls";

type Item = ScrollsMoment & {
  mediaType?: string;
  circleMomentID?: string;
  linkURL?: string;
  linkCaption?: string;
};
type Wire = Record<string, string | boolean | null>;
function fromCircles(row: Wire): Item {
  const str = (k: string) =>
    String(
      row[k] ??
        row[
          k
            .replace(/ID/g, "Id")
            .replace(/URL/g, "Url")
            .replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())
        ] ??
        "",
    );
  const data = str("imageDataBase64");
  return {
    id: str("scrollsMomentID") || str("id"),
    circleMomentID: str("id"),
    mediaType: str("mediaType"),
    user: {
      id: str("authorID"),
      username: str("authorUsername"),
      displayName: str("authorDisplayName"),
      avatarRef: str("authorAvatarRef"),
    },
    videoRef: str("mediaURL") || str("mediaObjectKey") || (data ? "data:image/jpeg;base64," + data : ""),
    linkURL: str("linkURL"),
    linkCaption: str("linkCaption"),
    createdAt: str("capturedAt"),
    expiresAt: str("expiresAt"),
    hasViewed: row.hasViewed === true || row.has_viewed === true,
  };
}
function media(ref?: string) {
  if (!ref) return null;
  if (/^data:image\/jpeg;base64,/.test(ref)) return ref;
  if (/^https:\/\//i.test(ref) || /^\/?(circles-)?moments\//.test(ref)) return normalizedAssetURL(ref);
  return null;
}
export function Moments() {
  const [items, update] = useState<Item[]>([]);
  const [id, open] = useState<string | null>(null);
  const viewer = useRef("");
  const index = items.findIndex((m) => m.id === id);
  const current = items[index];
  useEffect(() => {
    let disposed = false,
      pending = false;
    async function load() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const s = await readFreshSession();
        if (disposed) return;
        const user = s?.user.id || "";
        if (user !== viewer.current) {
          update([]);
          open(null);
          viewer.current = user;
        }
        if (!s) return;
        const [main, circles] = await Promise.allSettled([
          fetchMoments(user, s.token),
          request<Wire[]>(
            "/circles/moments?user_id=" + encodeURIComponent(user),
            { cache: "no-store" },
            s.token,
          ),
        ]);
        if (
          disposed ||
          user !== readSession()?.user.id ||
          (main.status === "rejected" && circles.status === "rejected")
        )
          return;
        const all = new Map<string, Item>();
        const native: Item[] = main.status === "fulfilled" && Array.isArray(main.value) ? main.value : [];
        const mirrored =
          circles.status === "fulfilled" && Array.isArray(circles.value)
            ? circles.value.map(fromCircles)
            : [];
        for (const m of [...native, ...mirrored]) {
          if (!m.user?.id || !m.id || m.liveSession || !(Date.parse(m.expiresAt || "") > Date.now()))
            continue;
          const key = m.circleMomentID || m.id;
          const old = all.get(key);
          const data = {
            ...m,
            id: old?.id || m.id,
            user: old?.user || m.user,
            videoRef: m.videoRef || old?.videoRef,
            linkURL: m.linkURL || old?.linkURL,
            linkCaption: m.linkCaption || old?.linkCaption,
            hasViewed: old?.hasViewed || m.hasViewed,
          };
          if (media(data.videoRef) || parsePinURL(data.linkURL)?.url.startsWith("https://"))
            all.set(key, data);
        }
        update(
          [...new Map([...all.values()].map((m) => [m.id, m])).values()].sort(
            (a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || ""),
          ),
        );
      } finally {
        pending = false;
      }
    }
    const refresh = () => void load().catch(() => {});
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      disposed = true;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  useEffect(() => {
    if (!current || current.hasViewed || viewer.current === current.user.id) return;
    const session = readSession();
    if (!session || session.user.id !== viewer.current) return;
    const circle = current.circleMomentID;
    const body = circle
      ? { moment_id: circle, viewer_id: viewer.current }
      : { momentId: current.id, userId: viewer.current };
    const timeout = setTimeout(
      () =>
        void request(
          circle ? "/circles/moments-view" : "/moments/view",
          { method: "POST", body: JSON.stringify(body) },
          session.token,
        )
          .then(() => update((old) => old.map((m) => (m.id === current.id ? { ...m, hasViewed: true } : m))))
          .catch(() => {}),
      350,
    );
    return () => clearTimeout(timeout);
  }, [current]);
  useEffect(() => {
    if (!items.length) return;
    const expires = Math.min(...items.map((item) => Date.parse(item.expiresAt!)));
    const timer = setTimeout(
      () => update((list) => list.filter((item) => Date.parse(item.expiresAt!) > Date.now())),
      Math.max(1, expires - Date.now() + 1),
    );
    return () => clearTimeout(timer);
  }, [items]);
  if (!items.length) return null;
  return (
    <>
      <section aria-label="Moments" className="mb-6 flex gap-4 overflow-x-auto py-2">
        {items.map((m) => (
          <button
            key={m.id}
            onClick={() => open(m.id)}
            className="flex w-16 shrink-0 flex-col items-center gap-1 text-xs"
          >
            <span
              className={
                "rounded-full border-2 p-1 " + (m.hasViewed ? "border-white/20" : "border-scrolls-gold")
              }
            >
              <Avatar user={m.user} size={50} />
            </span>
            <span className="w-full truncate">{m.user.username}</span>
          </button>
        ))}
      </section>
      {current && (
        <Viewer
          key={current.id}
          item={current}
          move={(delta) => open(items[index + delta]?.id ?? null)}
          close={() => open(null)}
        />
      )}
    </>
  );
}
function Viewer({ item, move, close }: { item: Item; move: (d: number) => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pin = parsePinURL(item.linkURL);
  const src = media(item.videoRef);
  const player = usePlayer();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const visibility = () => {
      setVisible(!document.hidden);
      if (document.hidden) {
        const p = latest.current;
        if (p.current?.id === item.id && p.isPlaying) p.toggle();
        ref.current?.querySelector("video")?.pause();
      }
    };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [item.id]);
  const latest = useRef(player);
  latest.current = player;
  useEffect(
    () => () => {
      const p = latest.current;
      if (p.current?.id === item.id && p.isPlaying) p.toggle();
    },
    [item.id],
  );
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLVideoElement) return;
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
      className="fixed inset-0 m-auto h-[100dvh] max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black"
    >
      <div className="mx-auto flex h-full max-w-xl flex-col px-3">
        <div className="flex shrink-0 items-center gap-3 py-3">
          <Avatar user={item.user} size={36} />
          <strong className="flex-1 truncate">@{item.user.username}</strong>
          <button aria-label="Close Moment" onClick={close} className="p-3">
            <X />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
          {pin && pin.url.startsWith("https://") ? (
            <div className="my-auto space-y-4">
              {!visible ? null : isPodcastPin(pin.url) ? (
                <PodcastPinPlayer url={pin.url} postID={item.id} title={item.linkCaption} />
              ) : (
                <PinPostFrame url={pin.url} source={pin.source} />
              )}
              {item.linkCaption && (
                <p className="whitespace-pre-wrap break-words text-center">{item.linkCaption}</p>
              )}
              <a
                className="block break-all rounded-2xl bg-white/10 p-4 text-center font-bold"
                href={pin.url}
                target="_blank"
                rel="noreferrer"
              >
                Open {pin.source} ↗
              </a>
            </div>
          ) : (
            src &&
            (item.mediaType === "image" || item.mediaType === "photo" || src.startsWith("data:") ? (
              <img className="h-full w-full object-contain" alt="Moment" src={src} />
            ) : (
              <video
                className="h-full w-full object-contain"
                controls
                playsInline
                autoPlay
                muted
                src={src}
                onEnded={() => move(1)}
              />
            ))
          )}
        </div>
        <div className="flex justify-between py-2">
          <button className="p-3" aria-label="Previous Moment" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button className="p-3" aria-label="Next Moment" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </dialog>
  );
}
