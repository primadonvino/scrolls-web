"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Ellipsis, LoaderCircle, Maximize2, Minimize2, Play, Volume2, VolumeX } from "lucide-react";
import { fetchAnglesPlayback } from "@/lib/api/scrolls";
import { readFreshSession, readSession } from "@/lib/auth/session";
import { AnglesTransport, type PlaybackState } from "@/lib/post/anglesTransport";
import { claimSnippet, releaseSnippet } from "@/lib/audio/snippetCoordinator";
import { usePlayer } from "@/components/player/PlayerProvider";
import styles from "./AnglesPostPlayer.module.css";

type Playback = Awaited<ReturnType<typeof fetchAnglesPlayback>>;

const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

export function AnglesPostPlayer({ postID }: { postID: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [reply, setReply] = useState<Playback>();
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);

  useEffect(() => {
    const node = box.current!;
    let viewer = readSession()?.user.id;
    function accountChanged() {
      const next = readSession()?.user.id;
      if (next !== viewer) {
        viewer = next;
        setReply(undefined);
        refresh((n) => n + 1);
      }
    }
    let observer: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
        rootMargin: "400px 0px",
      });
      observer.observe(node);
    } else setNear(true);
    window.addEventListener("scrolls-session-changed", accountChanged);
    window.addEventListener("storage", accountChanged);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scrolls-session-changed", accountChanged);
      window.removeEventListener("storage", accountChanged);
    };
  }, []);

  useEffect(() => {
    // Drop offscreen media and short-lived playback links instead of keeping
    // two decoders alive for every post in a long feed.
    if (!near) {
      setReply(undefined);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    let disposed = false;
    setFailed(false);
    async function load() {
      try {
        const session = await readFreshSession();
        if (signal.aborted) throw new Error();
        const data = await fetchAnglesPlayback(postID, session, signal);
        if (
          !(data.durationMS > 0) ||
          !data.tracks?.length ||
          data.tracks.some((t) => !t.video || !Number.isFinite(t.offsetMS) || !(t.rate > 0))
        )
          throw new Error();
        if (!disposed) setReply(data);
      } catch {
        if (!disposed) setFailed(true);
      } finally {
        clearTimeout(timeout);
      }
    }
    void load();
    return () => {
      disposed = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [near, postID, revision]);

  function retry() {
    setReply(undefined);
    setFailed(false);
    refresh((n) => n + 1);
  }
  return (
    <div ref={box} className={styles.frame}>
      {reply ? (
        <Stage playback={reply} retry={retry} />
      ) : failed ? (
        <div className={styles.message} role="status">
          Video unavailable
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      ) : (
        <LoaderCircle aria-label="Loading Angles video" className="animate-spin" />
      )}
    </div>
  );
}

function Stage({ playback, retry }: { playback: Playback; retry: () => void }) {
  const { tracks, videoCaption: caption } = playback;
  const duration = playback.durationMS / 1000;
  const stage = useRef<HTMLDivElement>(null);
  const transport = useRef<AnglesTransport | null>(null);
  const [state, setState] = useState<PlaybackState>("paused");
  const [time, setTime] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const resumeAfterDrag = useRef(false);
  const [selected, select] = useState(0);
  const [split, setSplit] = useState(false);
  const [locked, lock] = useState(true);
  const [audio, setAudio] = useState(
    Math.max(
      0,
      tracks.findIndex((t) => t.hasAudio !== false),
    ),
  );
  const [muted, mute] = useState(false);
  const [expanded, expand] = useState(false);
  const [menu, options] = useState(false);
  const [showBar, show] = useState(true);
  const touch = useRef<[number, number] | null>(null);
  const swiped = useRef(false);
  const player = usePlayer();
  const active = state === "playing" || state === "buffering";
  const multi = tracks.length > 1;
  const audible = tracks.some((t) => t.hasAudio !== false);
  const label = (index: number) =>
    tracks[index].camera ||
    (tracks[index].user?.username ? "@" + tracks[index].user.username : "Angle " + (index + 1));

  useEffect(() => {
    const root = stage.current!;
    const controller = new AnglesTransport(
      Array.from(root.querySelectorAll("video")),
      tracks,
      duration,
      (status, elapsed) => {
        setTime(elapsed);
        setState(status);
        if (status !== "playing" && status !== "buffering") releaseSnippet(pause);
      },
    );
    transport.current = controller;
    function visibility() {
      if (document.hidden) controller.pause();
    }
    function screenChange() {
      expand(document.fullscreenElement === root);
    }
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) controller.pause();
          });
    observer?.observe(root);
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("fullscreenchange", screenChange);
    return () => {
      releaseSnippet(pause);
      observer?.disconnect();
      controller.dispose();
      transport.current = null;
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("fullscreenchange", screenChange);
    };
  }, [tracks, duration]);

  // The shared audio coordinator needs a stable callback across renders.
  const pause = useRef(() => transport.current?.pause()).current;

  useEffect(() => {
    if (!expanded) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) expand(false);
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);

  useEffect(() => {
    if (!showBar || state !== "playing" || menu || scrub !== null) return;
    const timer = setTimeout(() => show(false), 3000);
    return () => clearTimeout(timer);
  }, [state, showBar, menu, scrub]);

  function play() {
    if (player.isPlaying) player.toggle();
    claimSnippet(pause);
    transport.current?.play();
    show(true);
  }
  function switchTo(i: number) {
    select(i);
    setSplit(false);
    options(false);
    show(true);
    if (!locked && tracks[i].hasAudio !== false) chooseAudio(i, muted);
  }
  function chooseAudio(i: number, silent: boolean) {
    transport.current?.sound(i, silent);
    setAudio(i);
    mute(silent);
    options(false);
  }
  async function fullscreen() {
    options(false);
    show(true);
    if (document.fullscreenElement === stage.current) {
      await document.exitFullscreen();
      return;
    }
    if (expanded) {
      expand(false);
      return;
    }
    try {
      if (!stage.current?.requestFullscreen || !document.fullscreenEnabled) throw new Error();
      await stage.current.requestFullscreen();
    } catch {
      expand(true);
    }
  }

  const value = scrub ?? time;
  return (
    <div
      ref={stage}
      data-expanded={expanded}
      className={styles.stage}
      onMouseMove={() => show(true)}
      onFocus={() => show(true)}
    >
      <div className={styles.picture} data-split={split}>
        {tracks.map((t, i) => (
          <video
            key={t.index}
            src={t.video}
            poster={t.thumbnail}
            aria-label={"Angle " + (i + 1)}
            playsInline
            preload="none"
            disablePictureInPicture
            style={{ opacity: split || selected === i ? 1 : 0 }}
            onLoadedMetadata={() => transport.current?.loaded(i)}
            onEnded={() => transport.current?.ended()}
            onError={() => transport.current?.fail()}
          />
        ))}
        {caption?.text && (
          <div className={styles.caption}>
            <span
              style={{
                left: caption.x * 100 + "%",
                top: caption.y * 100 + "%",
                transform: "translate(" + -caption.x * 100 + "%," + -caption.y * 100 + "%)",
                fontSize: "min(" + 5.4 * caption.scale + "cqw, 5vh)",
              }}
            >
              {caption.text}
            </span>
          </div>
        )}
      </div>
      {state === "failed" ? (
        <div role="status" className={styles.message}>
          An angle couldn’t load.
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      ) : (
        <button
          className={styles.surface}
          type="button"
          aria-label={active ? "Pause video" : "Play video"}
          onPointerDown={(e) => {
            touch.current = [e.clientX, e.clientY];
            swiped.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerCancel={() => (touch.current = null)}
          onPointerUp={(e) => {
            if (!touch.current || !multi) return;
            const dx = e.clientX - touch.current[0],
              dy = e.clientY - touch.current[1];
            touch.current = null;
            if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
              swiped.current = true;
              switchTo((selected + (dx < 0 ? 1 : -1) + tracks.length) % tracks.length);
            }
          }}
          onClick={(e) => {
            if (e.detail && swiped.current) return;
            if (menu) {
              options(false);
              return;
            }
            if (active) pause();
            else play();
          }}
        >
          {state === "buffering" ? (
            <span>
              <LoaderCircle className="animate-spin" />
            </span>
          ) : (
            !active && (
              <span>
                <Play fill="currentColor" />
              </span>
            )
          )}
        </button>
      )}
      <div className={styles.top}>
        {multi && (
          <div role="group" aria-label="Camera angle" className={styles.numbers}>
            {tracks.map((t, i) => (
              <button
                key={t.index}
                type="button"
                onClick={() => switchTo(i)}
                title={label(i)}
                aria-label={"Angle " + (i + 1) + ", " + label(i)}
                aria-pressed={!split && i === selected}
              >
                <span>{i + 1}</span>
              </button>
            ))}
          </div>
        )}
        <div className={styles.actions}>
          <button type="button" aria-label="Angles options" aria-expanded={menu} onClick={() => options(!menu)}>
            <span>
              <Ellipsis size={19} />
            </span>
          </button>
          <button type="button" aria-label={expanded ? "Exit full screen" : "Full screen"} onClick={fullscreen}>
            <span>{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</span>
          </button>
        </div>
      </div>
      {menu && (
        <div
          className={styles.menu}
          role="group"
          aria-label="Angles options"
          onKeyDown={(e) => {
            if (e.key === "Escape") options(false);
          }}
        >
          {multi && (
            <button
              type="button"
              onClick={() => {
                setSplit(!split);
                options(false);
              }}
            >
              {split ? "Single Angle" : "View All Angles"}
            </button>
          )}
          {audible && (
            <>
              <button
                type="button"
                role="switch"
                aria-checked={locked}
                onClick={() => {
                  lock(!locked);
                  if (locked && tracks[selected].hasAudio !== false) chooseAudio(selected, muted);
                }}
              >
                Audio Lock {locked && <Check size={17} />}
              </button>
              {tracks.map(
                (t, i) =>
                  t.hasAudio !== false && (
                    <button
                      key={t.index}
                      type="button"
                      aria-pressed={audio === i}
                      onClick={() => chooseAudio(i, false)}
                    >
                      <span>{label(i)}</span>
                      {audio === i && <Check size={17} />}
                    </button>
                  ),
              )}
              <button type="button" onClick={() => chooseAudio(audio, !muted)}>
                {muted ? "Unmute" : "Mute"}
                {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
            </>
          )}
        </div>
      )}
      {state !== "failed" && (
        <div className={styles.bottom} data-visible={showBar || !active || scrub !== null}>
          <span>{clock(value)}</span>
          <input
            aria-label="Video position"
            type="range"
            step="0.01"
            min="0"
            max={duration}
            value={value}
            style={{
              background:
                "linear-gradient(to right,white " +
                (value / duration) * 100 +
                "%,#ffffff55 0) center / 100% 4px no-repeat",
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              resumeAfterDrag.current = active;
              pause();
              setScrub(time);
            }}
            onChange={(e) => {
              const seconds = e.currentTarget.valueAsNumber;
              if (scrub === null) transport.current?.seek(seconds);
              else setScrub(seconds);
            }}
            onPointerUp={(e) => {
              transport.current?.seek(e.currentTarget.valueAsNumber);
              setScrub(null);
              if (resumeAfterDrag.current) play();
            }}
            onPointerCancel={() => {
              setScrub(null);
              if (resumeAfterDrag.current) play();
            }}
          />
          <span>{clock(duration)}</span>
        </div>
      )}
    </div>
  );
}
