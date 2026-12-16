"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, Square } from "lucide-react";
import { createMediaPost, requestUploadToken, uploadFileToR2 } from "@/lib/api/scrolls";
import { readFreshSession } from "@/lib/auth/session";
import { usePlayer } from "@/components/player/PlayerProvider";

type Draft = { file: File; header: string; url: string; id: string };
let registered = false;

async function encode(blob: Blob, context: AudioContext): Promise<Draft> {
  const { AudioBufferSource, BufferTarget, Mp4OutputFormat, Output } = await import("mediabunny");
  if (!registered) {
    (await import("@mediabunny/aac-encoder")).registerAacEncoder();
    registered = true;
  }
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  // Leave room for AAC packet padding under the server's one-minute limit.
  const frames = Math.min(decoded.length, Math.floor(decoded.sampleRate * 59.93));
  if (frames < decoded.sampleRate / 4) throw new Error("Record a little longer and try again.");
  const buffer = context.createBuffer(1, frames, decoded.sampleRate);
  const data = buffer.getChannelData(0);
  data.set(decoded.getChannelData(0).subarray(0, frames));
  const bars = Array.from({ length: 48 }, (_, i) => {
    let peak = 0;
    for (let j = Math.floor((i * frames) / 48); j < ((i + 1) * frames) / 48; j++)
      peak = Math.max(peak, Math.abs(data[j]));
    return Math.min(15, Math.round(Math.sqrt(peak) * 18)).toString(16);
  }).join("");
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new AudioBufferSource({ codec: "aac", bitrate: 96000 });
  output.addAudioTrack(source);
  await output.start();
  await source.add(buffer);
  source.close();
  await output.finalize();
  const file = new File([target.buffer!], "voice.m4a", { type: "audio/mp4" });
  return {
    file,
    url: URL.createObjectURL(file),
    id: crypto.randomUUID(),
    header: "[VOICE] " + Math.round(buffer.duration * 1000) + " " + bars,
  };
}

export function VoiceComposer() {
  const router = useRouter();
  const player = usePlayer();
  const [draft, setDraft] = useState<Draft>();
  const [caption, setCaption] = useState("");
  const [message, setMessage] = useState("");
  const [stage, setStage] = useState<"ready" | "starting" | "recording" | "encoding" | "posting">("ready");
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const active = useRef(true);
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      window.clearInterval(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      void ctx.current?.close();
    };
  }, []);
  useEffect(
    () => () => {
      if (draft) URL.revokeObjectURL(draft.url);
    },
    [draft],
  );
  async function record() {
    setMessage("");
    setStage("starting");
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error("Voice recording requires a browser with microphone support.");
      if (player.isPlaying) player.toggle();
      ctx.current = new AudioContext({ sampleRate: 48000 });
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (!active.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = async () => {
        window.clearInterval(timer.current);
        rec.stream.getTracks().forEach((t) => t.stop());
        if (!active.current) return;
        setStage("encoding");
        try {
          const next = await encode(new Blob(chunks, { type: rec.mimeType }), ctx.current!);
          if (active.current) setDraft(next);
          else URL.revokeObjectURL(next.url);
        } catch {
          setMessage("Couldn’t prepare this recording. Please record again.");
        } finally {
          void ctx.current?.close();
          ctx.current = null;
          setStage("ready");
        }
      };
      rec.start();
      setElapsed(0);
      setStage("recording");
      const started = performance.now();
      timer.current = window.setInterval(() => {
        const seconds = (performance.now() - started) / 1000;
        setElapsed(Math.min(60, Math.floor(seconds)));
        if (seconds >= 60 && rec.state === "recording") rec.stop();
      }, 100);
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      void ctx.current?.close();
      ctx.current = null;
      setMessage(err instanceof Error ? err.message : "Microphone unavailable.");
      setStage("ready");
    }
  }
  async function publish() {
    if (!draft || stage !== "ready") return;
    setStage("posting");
    setMessage("");
    try {
      const session = await readFreshSession();
      if (!session) throw new Error("Sign in to post.");
      const owner = session.user.id.toLowerCase();
      const asset = await requestUploadToken(session.token, {
        objectKey: "posts/" + owner + "/" + draft.id + "/asset/" + draft.id + ".m4a",
        contentType: "audio/mp4",
        maxBytes: 2 * 1024 * 1024,
      });
      await uploadFileToR2(asset, draft.file);
      await createMediaPost(
        {
          id: draft.id,
          authorID: owner,
          type: "video",
          caption: (draft.header + "\n" + caption.trim()).trim(),
          asset,
        },
        session.token,
      );
      router.push("/feed");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Couldn’t publish.");
      setStage("ready");
    }
  }
  return (
    <div className="mt-5 space-y-4 rounded-3xl bg-white/5 p-5">
      <h2 className="text-xl font-bold">Voice post</h2>
      {draft && stage !== "recording" && <audio controls className="w-full" src={draft.url} />}
      {stage === "recording" ? (
        <button
          onClick={() => recorder.current?.stop()}
          className="flex items-center gap-3 rounded-full bg-red-500 px-5 py-3 font-bold"
        >
          <Square size={16} fill="currentColor" /> Stop · {elapsed}s / 60s
        </button>
      ) : (
        <button
          disabled={stage !== "ready"}
          onClick={record}
          className="flex items-center gap-2 rounded-full bg-white px-5 py-3 font-bold text-black"
        >
          <Mic size={18} />
          {stage === "encoding"
            ? "Preparing…"
            : stage === "starting"
              ? "Starting…"
              : draft
                ? "Record again"
                : "Record up to one minute"}
        </button>
      )}
      {draft && (
        <>
          <textarea
            aria-label="Caption"
            maxLength={220}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a caption (optional)"
            className="w-full rounded-xl bg-black p-3"
          />
          <button
            onClick={publish}
            disabled={stage !== "ready"}
            className="rounded-full bg-scrolls-gold px-6 py-3 font-bold text-black disabled:opacity-50"
          >
            {stage === "posting" ? "Posting…" : "Post"}
          </button>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
