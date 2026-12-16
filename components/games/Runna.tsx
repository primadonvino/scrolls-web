"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Volume2, VolumeX } from "lucide-react";
import { usePlayer } from "@/components/player/PlayerProvider";

export function speed(m: number) {
  return Math.min(32, 13 + 0.014 * m + (5 * m) / (m + 185));
}
type Gate = { d: number; blocked: number[] };
export class Road {
  m = 0;
  lane = 0;
  x = 0;
  jump = 0;
  caught = false;
  phase = 0;
  gates: Gate[] = [{ d: 32, blocked: [0] }];
  gap = Math.random() < 0.5 ? -1 : 1;
  constructor() {
    this.fill();
  }
  fill() {
    let d = this.gates[this.gates.length - 1].d;
    while (d < this.m + 105) {
      const narrow = Math.random() < Math.min(0.96, 0.15 + d / 600);
      const cross = this.gap !== 0 && d > 200 && narrow && Math.random() < 1 / 3;
      this.gap = cross ? -this.gap : this.gap === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0;
      const closed = [-1, 0, 1].filter((x) => x !== this.gap);
      d += Math.max(
        19 + Math.floor(Math.random() * 4) - 4 * Math.min(1, d / 900),
        speed(d + 30) * (cross ? 0.88 : 0.56),
      );
      this.gates.push({ d, blocked: narrow ? closed : [closed[Math.floor(Math.random() * 2)]] });
    }
  }
  move(dir: number) {
    if (dir === 0) {
      if (this.jump === 0) this.jump = 0.8;
    } else this.lane = Math.max(-1, Math.min(1, this.lane + dir));
  }
  get height() {
    return 4 * (this.jump / 0.8) * (1 - this.jump / 0.8);
  }
  step(dt: number) {
    while (dt > 0 && !this.caught) {
      const t = Math.min(dt, 1 / 120);
      dt -= t;
      const v = speed(this.m);
      this.m += t * v;
      this.phase += t * (9.4 + 0.27 * v);
      this.x += Math.sign(this.lane - this.x) * Math.min(Math.abs(this.lane - this.x), t * 7);
      this.jump = Math.max(0, this.jump - t);
      if (this.m >= this.gates[0].d) {
        const gate = this.gates.shift()!;
        this.caught = this.height < 0.52 && gate.blocked.some((l) => Math.abs(l - this.x) <= 0.55);

        this.fill();
      }
    }
  }
}
function paint(c: CanvasRenderingContext2D, r: Road, poster: boolean) {
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function oval(color: string, x: number, y: number, w: number, h: number) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function line(color: string, w: number, ...p: number[]) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  const sky = c.createLinearGradient(0, 0, 0, 242);
  sky.addColorStop(0, "#25154c");
  sky.addColorStop(0.63, "#b2468c");
  sky.addColorStop(1, "#ff985e");
  c.fillStyle = sky;
  c.fillRect(0, 0, 390, 245);
  oval("#ffcb75", 195, 190, 63, 63);
  for (let i = 0; i < 6; i++) rect("#ec776d", 130, 187 + i * 9, 130, 2 + i * 0.55);
  for (let i = 0; i < 22; i++) {
    const h = 28 + Math.abs(i - 10) * 7 + Math.sin(i * 19) * 29;
    rect(i % 2 ? "#342055" : "#49265f", i * 19, 246 - h, 20, h);
    for (let j = 0; j < 4; j++) rect("#f59ab3", i * 19 + 4, 250 - h + j * 10, 8, 2);
  }
  rect("#201433", 0, 242, 390, 518);
  c.beginPath();
  c.moveTo(171, 242);
  c.lineTo(219, 242);
  c.lineTo(503, 760);
  c.lineTo(-113, 760);
  c.fillStyle = "#383453";
  c.fill();
  for (const side of [-1, 1]) {
    line("#ff609f", 4, 195 + side * 24, 242, 195 + side * 307, 760);
    line("#775287", 3, 195 + side * 27, 242, 195 + side * 334, 760);
  }
  const depth = (d: number) => 9 / (9 + d);
  for (let i = 20; i >= 0; i--) {
    const z = depth(i * 5 + 5 - (r.m % 5));
    const y = 242 + 325 * z;
    for (const side of [-1, 1]) {
      const x = 195 + side * (8 + 59 * z);
      line("#e3d8ff", 0.5 + 3 * z, x, y, x + side * 6 * z * z, y + 40 * z * z);
      if (i % 4 === 0) {
        const px = 195 + side * (38 + 310 * z),
          top = y - z * 365;
        line("#160f31", 15 * z, px, y, px - side * z * 23, top);
        for (const b of [-1, 1])
          for (const a of [-1, 0, 1])
            line(
              "#160f31",
              15 * z,
              px - side * z * 23,
              top,
              px + b * 53 * z,
              top + a * 49 * z,
              px + b * 102 * z,
              top + (a * 63 + 33) * z,
            );
      }
    }
  }
  for (let i = r.gates.length - 1; i >= 0; i--) {
    const g = r.gates[i],
      z = depth(g.d - r.m);
    if (g.d - r.m > 74) continue;
    for (const l of g.blocked) {
      c.save();
      c.translate(195 + l * (16 + 118 * z), 242 + 325 * z);
      c.scale(z, z);
      oval("#201730", 0, 0, 57, 7);
      for (const a of [-39, 39]) rect("#17142b", a - 5, -52, 10, 52);
      rect("#ee4d32", -55, -58, 110, 39);
      rect("#ffae40", -55, -58, 110, 6);
      for (let j = -48; j < 45; j += 25) line("#fff5d2", 11, j, -21, j + 17, -51);
      c.restore();
    }
  }
  function person(x: number, y: number, s: number, suit: boolean, t: number) {
    const swing = Math.sin(t),
      skin = suit ? "#b97854" : "#eeae84",
      shirt = suit ? "#13152a" : "#215378";
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.lineCap = "round";
    for (const k of [-1, 1]) {
      const foot = k * (12 + 9 * swing),
        fy = -5 - Math.max(0, k * swing) * 29;
      line(suit ? "#15172b" : "#99a8c6", 16, k * 9, -63, k * (13 - 6 * swing), -35, foot, fy);
      line("#201526", 13, foot - 4, fy, foot + 6, fy);
      line("#c48259", 3, foot - 7, fy + 5, foot + 10, fy + 5);
      line(shirt, 14, k * 16, -106, k * (29 - 6 * swing), -82);
      line(suit ? shirt : skin, 10, k * (29 - 6 * swing), -82, k * 32, -76 + k * swing * 21);
      oval(skin, k * 32, -76 + k * swing * 21, 6, 7);
    }
    rect(shirt, -22, -113, 44, 56);
    oval(shirt, 0, -111, 22, 8);
    line(suit ? "#32344b" : "#5184a3", 3, -18, -109, 0, -104, 18, -109);
    oval(skin, 0, -133, 22, 25);
    oval(suit ? "#161020" : "#996747", 0, -139, 23, 20);
    if (!suit) oval("#c99569", 0, -145, 19, 12);
    if (poster && !suit) {
      oval(skin, 0, -130, 21, 20);
      for (const k of [-1, 1]) {
        oval("#27172c", k * 8, -133, 2, 3);
        line("#633937", 2, k * 5, -139, k * 13, -140);
      }
      line("#965c48", 4, -14, -120, 0, -114, 14, -120);
      line("#6c3f45", 2, -5, -122, 5, -122);
      line("#ffd873", 2, -13, -111, 0, -98, 13, -111);
    }
    c.restore();
  }
  const px = 195 + r.x * 134;
  oval("#16132a", px, 567, 46 - r.height * 16, 10);
  person(px, 567 - r.height * 115, poster ? 1.35 : 1, false, r.phase);
  for (const side of [-1, 1])
    person(195 + side * (r.caught ? 54 : 124), r.caught ? 633 : 784, 1.24, true, r.phase + side);
}
export default function Runna() {
  const canvas = useRef<HTMLCanvasElement>(null),
    audio = useRef<HTMLAudioElement>(null);
  const player = usePlayer();
  const touch = useRef<[number, number] | null>(null);
  const [road] = useState(() => ({ current: new Road() }));
  const [state, set] = useState<"menu" | "running" | "paused" | "caught">("menu");
  const [muted, mute] = useState(false),
    [meters, score] = useState(0),
    [best, record] = useState(0);
  useEffect(() => {
    try {
      record(Number(localStorage.getItem("runna.best")) || 0);
      mute(localStorage.getItem("runna.muted") === "1");
    } catch {}
  }, []);
  useEffect(() => {
    const song = audio.current;
    return () => song?.pause();
  }, []);
  function start() {
    if (state !== "paused") {
      road.current = new Road();
      score(0);
    }
    if (audio.current) audio.current.volume = 0.5;
    if (!muted) {
      if (player.isPlaying) player.toggle();
      void audio.current?.play().catch(() => mute(true));
    }
    set("running");
  }
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const r = road.current;
    paint(ctx, r, state === "menu");
    if (state !== "running") {
      audio.current?.pause();
      return;
    }
    let frame = 0,
      last = performance.now();
    function tick(now: number) {
      r.step(Math.min(0.05, (now - last) / 1000));
      last = now;
      paint(ctx, r, false);
      score(Math.floor(r.m));
      if (r.caught) {
        set("caught");
        const next = Math.max(best, Math.floor(r.m));
        record(next);
        try {
          localStorage.setItem("runna.best", String(next));
        } catch {}
      } else frame = requestAnimationFrame(tick);
    }
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.key === "p") {
        set("paused");
        return;
      }
      const move = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, " ": 0 } as Record<string, number>)[e.key];
      if (move !== undefined && (e.key !== " " || !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        r.move(move);
      }
    }
    const pause = () => {
      if (document.hidden) set("paused");
    };
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("keydown", key);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("keydown", key);
    };
  }, [state, best]);
  return (
    <div className="relative mx-auto aspect-[390/760] h-[min(100dvh,195vw)] max-w-full overflow-hidden bg-black text-white">
      <audio ref={audio} loop preload="none" src="/Runna-Runnin.m4a" />
      <canvas
        ref={canvas}
        width="780"
        height="1520"
        className="h-full w-full touch-none"
        aria-label="Runna. Swipe or use the arrow keys to move. Tap or press space to jump."
        onPointerDown={(e) => {
          touch.current = [e.clientX, e.clientY];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (state !== "running" || !touch.current) return;
          const dx = e.clientX - touch.current[0],
            dy = e.clientY - touch.current[1];
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
          touch.current = null;
          if (Math.abs(dx) > Math.abs(dy)) road.current.move(Math.sign(dx));
          else if (dy < 0) road.current.move(0);
        }}
        onPointerCancel={() => (touch.current = null)}
        onPointerUp={() => {
          if (state === "running" && touch.current) road.current.move(0);
          touch.current = null;
        }}
      />
      <div className="absolute inset-x-4 top-4 flex items-center gap-2 pl-12">
        <button
          className="rounded-full bg-black/50 p-3"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={(e) => {
            e.currentTarget.blur();
            if (muted && state === "running") {
              if (player.isPlaying) player.toggle();
              void audio.current?.play().catch(() => mute(true));
            } else audio.current?.pause();
            mute(!muted);
            try {
              localStorage.setItem("runna.muted", muted ? "0" : "1");
            } catch {}
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <strong className="mx-auto rounded-full bg-black/50 px-4 py-2 tabular-nums">
          {state === "running" ? meters + " m" : "Best " + best + " m"}
        </strong>
        {state === "running" && (
          <button className="rounded-full bg-black/50 p-3" aria-label="Pause" onClick={() => set("paused")}>
            <Pause />
          </button>
        )}
      </div>
      {state === "menu" && (
        <h1
          style={{ textShadow: "0 5px #412052, 0 8px #e83681" }}
          className="absolute inset-x-0 top-[13%] text-center text-6xl font-black italic tracking-tight text-lime-200"
        >
          RUNNA
        </h1>
      )}
      {state !== "running" && (
        <div
          className={
            "absolute inset-x-0 bottom-0 flex flex-col items-center justify-center gap-3 text-center " +
            (state === "menu" ? "bg-gradient-to-t from-black pt-9 pb-6" : "top-20 bg-black/60")
          }
        >
          {state !== "menu" && (
            <h2 className="text-3xl font-black italic">
              {state === "caught" ? "CAUGHT!" : "PAUSED"} · {meters} m
            </h2>
          )}
          <button
            onClick={start}
            className="rounded-full bg-lime-300 px-16 py-3 text-xl font-black italic text-black"
          >
            {state === "menu" ? "RUN" : state === "paused" ? "RESUME" : "RUN AGAIN"}
          </button>
          <p className="text-xs font-semibold">Swipe or use ← → to move · Tap or press ↑ to jump</p>
          <p className="text-xs text-white/80">♫ Runnin · Toni Todaro</p>
        </div>
      )}
    </div>
  );
}
