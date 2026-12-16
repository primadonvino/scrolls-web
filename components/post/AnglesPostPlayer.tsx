"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { fetchAnglesPlayback } from "@/lib/api/scrolls";
import { readFreshSession, readSession } from "@/lib/auth/session";

type Playback = Awaited<ReturnType<typeof fetchAnglesPlayback>>;

export function AnglesPostPlayer({ postID }: { postID: string }) {
  const [playback, setPlayback] = useState<Playback>();
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const pending = useRef<AbortController | null>(null);
  const position = useRef(0);
  const shouldPlay = useRef(true);
  const track = playback?.tracks[selected];
  const caption = playback?.videoCaption;
  const duration = (playback?.durationMS ?? 0) / 1000;
  const start = (track?.offsetMS ?? 0) / 1000;
  const rate = track?.rate ?? 1;
  const end = start + duration * rate;

  useEffect(() => {
    let viewer = readSession()?.user.id;
    function accountChanged() {
      const next = readSession()?.user.id;
      if (viewer === next) return;
      viewer = next;
      pending.current?.abort();
      pending.current = null;
      video.current?.pause();
      setPlayback(undefined);
      setSelected(0);
      setLoading(false);
      setUnavailable(false);
      position.current = 0;
      shouldPlay.current = true;
    }
    window.addEventListener("scrolls-session-changed", accountChanged);
    window.addEventListener("storage", accountChanged);
    return () => {
      pending.current?.abort();
      window.removeEventListener("scrolls-session-changed", accountChanged);
      window.removeEventListener("storage", accountChanged);
    };
  }, []);

  async function load() {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setUnavailable(false);
    try {
      const session = await readFreshSession();
      if (request.signal.aborted) return;
      const reply = await fetchAnglesPlayback(postID, session, request.signal);
      if (request.signal.aborted) return;
      if (!(reply.durationMS > 0) || reply.tracks?.length !== 2 || reply.tracks.some((item) => !(item.rate > 0))) {
        throw new Error("Angles playback is unavailable.");
      }
      setPlayback(reply);
    } catch {
      if (!request.signal.aborted) setUnavailable(true);
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setLoading(false);
      }
    }
  }

  function selectAngle(index: number) {
    if (index === selected || !video.current) return;
    const current = video.current;
    position.current = Math.min(duration, Math.max(0, (current.currentTime - start) / rate));
    shouldPlay.current = !current.paused;
    current.pause();
    setSelected(index);
  }

  if (loading || !track || unavailable) {
    return (
      <div className="grid min-h-32 place-items-center gap-2 rounded-2xl bg-black/30 p-4 text-center">
        {unavailable ? <p role="status" className="text-sm text-white/75">This Angles video couldn’t load.</p> : null}
        <button type="button" onClick={load} disabled={loading}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold hover:bg-white/15 disabled:opacity-60">
          <Play size={16} aria-hidden />
          {loading ? "Loading Angles…" : unavailable ? "Retry Angles" : "Play Angles"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl" style={{ containerType: "inline-size" }}>
      <video
        key={track.video}
        ref={video}
        src={track.video}
        poster={track.thumbnail}
        className="max-h-[70vh] w-full rounded-2xl bg-black object-contain"
        aria-label={`Angle ${selected + 1}`}
        playsInline
        controls
        preload="metadata"
        onLoadedMetadata={({ currentTarget: element }) => {
          element.playbackRate = rate;
          element.currentTime = start + position.current * rate;
          if (shouldPlay.current) void element.play().catch(() => {});
        }}
        onSeeking={({ currentTarget: element }) => {
          if (element.currentTime < start) element.currentTime = start;
          if (element.currentTime > end) element.currentTime = end;
        }}
        onTimeUpdate={({ currentTarget: element }) => {
          if (element.currentTime >= end && !element.paused) {
            element.pause();
            element.currentTime = start;
          }
        }}
        onError={() => setUnavailable(true)}
      />
      {caption?.text && (
        <div className="pointer-events-none absolute inset-x-1.5 bottom-11 top-[52px]">
          <span className="absolute w-max max-w-full whitespace-pre-wrap break-words rounded-xl bg-black/60 px-[3cqw] py-[1.6cqw] text-center font-semibold leading-tight text-white"
            style={{
              left: `${caption.x * 100}%`, top: `${caption.y * 100}%`,
              transform: `translate(${-caption.x * 100}%, ${-caption.y * 100}%)`,
              fontSize: `min(${5.4 * caption.scale}cqw, 5vh)`, overflowWrap: "anywhere",
            }}>
            {caption.text}
          </span>
        </div>
      )}
      </div>
      <div role="group" aria-label="Camera angle" className="flex flex-wrap gap-2">
        {playback.tracks.map((item, index) => (
          <button type="button" key={item.index} onClick={() => selectAngle(index)} aria-pressed={index === selected}
            className="min-h-10 rounded-full border border-white/20 px-3 text-sm font-semibold hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-black">
            {item.camera || (item.user.username ? `@${item.user.username}` : `Angle ${index + 1}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
