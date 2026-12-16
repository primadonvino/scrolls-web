"use client";
import { Play, Pause } from "lucide-react";
import { usePlayer } from "@/components/player/PlayerProvider";
export function VoicePlayer({
  id,
  url,
  header,
  author,
}: {
  id: string;
  url: string;
  header: string;
  author: string;
}) {
  const player = usePlayer();
  const [, ms, bars] = header.split(" ");
  const current = player.current?.id === id;
  const playing = current && player.isPlaying;
  const seconds = Math.ceil(Number(ms) / 1000);
  return (
    <button
      type="button"
      aria-label={playing ? "Pause voice post" : "Play voice post"}
      onClick={() =>
        current ? player.toggle() : player.play({ id, title: "Voice post", subtitle: author, audioURL: url })
      }
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white/5 p-3"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-500">
        {playing ? <Pause fill="white" size={18} /> : <Play fill="white" size={18} />}
      </span>
      <span className="flex h-10 min-w-0 flex-1 items-center gap-[2px]" aria-hidden>
        {Array.from(bars, (bar, i) => (
          <span
            key={i}
            className="flex-1 rounded-full bg-blue-400"
            style={{ height: 4 + parseInt(bar, 16) * 2 }}
          />
        ))}
      </span>
      <span className="text-sm tabular-nums">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
    </button>
  );
}
