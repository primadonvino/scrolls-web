"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play } from "lucide-react";
import { usePlayer } from "@/components/player/PlayerProvider";
import { directPodcastAudio, podcastLink, spotifyPin, type PodcastPinReply } from "@/lib/post/podcastPin";

export function isPodcastPin(url: string) {
  return Boolean(spotifyPin(url) || podcastLink(url)?.hostname === "podcasts.apple.com" || directPodcastAudio(url));
}

export function PodcastPinPlayer({ url, postID, title }: { url: string; postID: string; title?: string | null }) {
  const player = usePlayer();
  const marker = useRef<HTMLDivElement>(null);
  const direct = directPodcastAudio(url);
  const [nearby, setNearby] = useState(false);
  const [reply, setReply] = useState<PodcastPinReply | null>(null);
  const spotify = spotifyPin(url);

  useEffect(() => {
    if (nearby || direct || !marker.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setNearby(true);
      return;
    }
    let timer: number | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.isIntersecting) timer = window.setTimeout(() => setNearby(true), 250);
    });
    observer.observe(marker.current);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [direct, nearby]);

  useEffect(() => {
    if (!nearby || direct) return;
    const controller = new AbortController();
    fetch(`/api/podcast-pin?${new URLSearchParams({ url })}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<PodcastPinReply> : {})
      .then((result) => { if (!controller.signal.aborted) setReply(result); })
      .catch(() => { if (!controller.signal.aborted) setReply({}); });
    return () => controller.abort();
  }, [direct, nearby, url]);

  const audio = direct ? { audioURL: direct, title: title || "Podcast" } : reply?.audio;
  const isCurrent = player.current?.id === postID;
  const playing = isCurrent && player.isPlaying;
  const embedURL = reply?.embedURL ?? (spotify && !spotify.short ? spotify.embed.href : undefined);

  return <div ref={marker}>
    {audio ? (
      <button type="button" onClick={() => isCurrent ? player.toggle() : player.play({ id: postID, ...audio })}
        className="flex min-h-[76px] w-full items-center gap-3 rounded-2xl bg-white/5 p-3 text-left hover:bg-white/10"
        aria-label={`${playing ? "Pause" : "Play"} ${audio.title}`}>
        {"artworkURL" in audio && audio.artworkURL && <img alt="" loading="lazy" className="h-16 w-16 rounded-xl object-cover" src={audio.artworkURL}/>}
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-black">
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{audio.title}</span>
          <span className="block truncate text-xs text-white/65">{"subtitle" in audio ? audio.subtitle ?? "Podcast" : "Podcast"}</span>
        </span>
      </button>
    ) : reply && embedURL ? (
      <iframe src={embedURL} title="Spotify player" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        className="block w-full rounded-2xl border-0" height={/\/embed\/(album|playlist|artist)\//.test(embedURL) ? 352 : 152} />
    ) : reply ? (
      <a href={url} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/75 hover:underline">
        <Headphones size={16} /> {spotify ? "Open in Spotify" : "Open in Apple Podcasts"}
      </a>
    ) : (
      <div role="status" className="grid min-h-[76px] place-items-center rounded-2xl bg-white/5 text-sm text-white/65">Finding podcast audio…</div>
    )}
  </div>;
}
