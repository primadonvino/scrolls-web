"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Chess, type Square } from "chess.js";
const Runna = dynamic(() => import("./Runna"), { ssr: false });
const pieces: Record<string, string> = {
  wp: "♙",
  wn: "♘",
  wb: "♗",
  wr: "♖",
  wq: "♕",
  wk: "♔",
  bp: "♟",
  bn: "♞",
  bb: "♝",
  br: "♜",
  bq: "♛",
  bk: "♚",
};
const cells = Array.from({ length: 64 }, (_, i) => i);
function square(i: number) {
  return ("abcdefgh"[i % 8] + (8 - Math.floor(i / 8))) as Square;
}
function checkers() {
  return cells.map(
    (i) => (((i % 8) + Math.floor(i / 8)) % 2 === 0 ? 0 : i < 24 ? -1 : i >= 40 ? 1 : 0) as number,
  );
}
type Move = { a: number; b: number; take?: number };
function moves(board: number[], side: number, forced: number | null) {
  const options: Move[] = [];
  for (const a of cells) {
    if (Math.sign(board[a]) !== side || (forced !== null && forced !== a)) continue;
    for (const dy of Math.abs(board[a]) === 2 ? [1, -1] : [-side]) {
      for (const dx of [-1, 1]) {
        const step = dy * 8 + dx,
          b = a + step;
        if (Math.abs((b % 8) - (a % 8)) !== 1) continue;
        if (board[b] === 0) options.push({ a, b });
        else if (
          Math.sign(board[b]) === -side &&
          board[b + step] === 0 &&
          Math.abs(((b + step) % 8) - (a % 8)) === 2
        )
          options.push({ a, b: b + step, take: b });
      }
    }
  }
  const jumps = options.filter((o) => o.take !== undefined);
  return forced !== null || jumps.length ? jumps : options;
}
function Table({ chess }: { chess: boolean }) {
  const [game] = useState(() => new Chess());
  const [board, update] = useState(checkers);
  const [turn, change] = useState(1),
    [pick, select] = useState<number | null>(null),
    [forced, force] = useState<number | null>(null);
  const [solo, mode] = useState(false),
    [round, reset] = useState(0);
  const [promotion, promote] = useState<"q" | "n" | "b" | "r">("q");
  const options: Move[] = chess
    ? game
        .moves({ verbose: true })
        .map((m) => ({
          a: cells.find((i) => square(i) === m.from)!,
          b: cells.find((i) => square(i) === m.to)!,
        }))
    : moves(board, turn, forced);
  const over = chess ? game.isGameOver() : !options.length;
  const side = turn === 1 ? "White" : "Black";
  function play(move: Move) {
    const { a, b, take } = move;
    if (chess) game.move({ from: square(a), to: square(b), promotion: solo && turn < 0 ? "q" : promotion });
    else {
      const next = board.slice();
      const crown = Math.abs(next[a]) === 1 && (b < 8 || b >= 56);
      next[b] = crown ? turn * 2 : next[a];
      next[a] = 0;
      if (take !== undefined) next[take] = 0;
      update(next);
      if (take !== undefined && !crown && moves(next, turn, b).length) {
        force(b);
        select(b);
        return;
      }
    }
    force(null);
    select(null);
    change(-turn);
  }
  useEffect(() => {
    if (!solo || turn > 0 || over) return;
    const timer = setTimeout(() => {
      const captures = chess ? options.filter((m) => game.get(square(m.b))) : [];
      const list = captures.length ? captures : options;
      play(list[Math.floor(Math.random() * list.length)]);
    }, 360);
    return () => clearTimeout(timer);
  });
  function restart() {
    game.reset();
    update(checkers());
    select(null);
    force(null);
    change(1);
    reset(round + 1);
  }
  return (
    <section className="w-full max-w-lg px-3 text-center">
      <h1 className="text-3xl font-black">{chess ? "Chess" : "Checkers"}</h1>
      <button
        onClick={() => {
          mode(!solo);
          restart();
        }}
        className="my-3 rounded-full bg-white/10 px-5 py-2 text-sm"
      >
        {solo ? "Vs computer · Switch to two players" : "Two players · Switch to solo"}
      </button>
      <p role="status" className="mb-3 font-semibold text-amber-200">
        {over
          ? chess && game.isDraw()
            ? "Draw"
            : (turn === 1 ? "Black" : "White") + " wins"
          : forced !== null
            ? "Keep jumping"
            : side +
              " to move" +
              (chess && game.inCheck()
                ? " · Check"
                : !chess && options[0]?.take !== undefined
                  ? " · Capture required"
                  : "")}
      </p>
      <div className="grid aspect-square grid-cols-8 overflow-hidden rounded-xl">
        {(!solo && turn < 0 ? cells.slice().reverse() : cells).map((i) => {
          const p = game.get(square(i));
          const target = options.find((o) => o.a === pick && o.b === i);
          const white = chess ? p?.color === "w" : board[i] > 0;
          return (
            <button
              key={i}
              aria-label={square(i) + (chess && p ? " " + p.color + p.type : "")}
              disabled={over || (solo && turn < 0)}
              style={{
                background:
                  pick === i ? "#e9b149" : ((i % 8) + Math.floor(i / 8)) % 2 ? "#648378" : "#efdfc6",
                color: white ? "white" : "#151b27",
                textShadow: "0 1px 3px #132136",
                fontSize: "min(8vw,40px)",
              }}
              className="relative grid aspect-square place-items-center leading-none"
              onClick={() => {
                if (target) play(target);
                else if (forced === null) select(options.some((o) => o.a === i) ? i : null);
              }}
            >
              {chess
                ? p
                  ? pieces[p.color + p.type]
                  : ""
                : board[i]
                  ? Math.abs(board[i]) === 2
                    ? "♛"
                    : "●"
                  : ""}
              {target && (
                <span className="absolute inset-1 rounded-full border-4 border-yellow-400 bg-amber-300/25" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex justify-center gap-3">
        {chess && (
          <select
            className="rounded-full bg-zinc-800 px-3 text-sm"
            aria-label="Promote pawn to"
            value={promotion}
            onChange={(e) => promote(e.target.value as typeof promotion)}
          >
            <option value="q">Promote to queen</option>
            <option value="n">Knight</option>
            <option value="b">Bishop</option>
            <option value="r">Rook</option>
          </select>
        )}
        <button className="rounded-full bg-white px-5 py-2 text-black" onClick={restart}>
          New game
        </button>
      </div>
    </section>
  );
}
function Dice() {
  const [dice, roll] = useState([1, 1]),
    [point, set] = useState(0),
    [message, say] = useState("Roll 7 or 11 to win. 2, 3 or 12 loses."),
    [rolling, busy] = useState(false);
  const [wins, win] = useState(0),
    [losses, lose] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function toss() {
    if (rolling) return;
    busy(true);
    timer.current = window.setTimeout(() => {
      const pair = [1, 1].map(() => 1 + Math.floor(Math.random() * 6));
      roll(pair);
      busy(false);
      const n = pair[0] + pair[1];
      const won = point ? n === point : n === 7 || n === 11;
      if (won || (point ? n === 7 : [2, 3, 12].includes(n))) {
        say(n + (won ? " · You win!" : " · You lose"));
        if (won) win(wins + 1);
        else lose(losses + 1);
        set(0);
      } else {
        set(point || n);
        say("Roll " + (point || n) + " before a 7.");
      }
    }, 550);
  }
  return (
    <div className="w-full max-w-md rounded-3xl border-8 border-amber-900 bg-emerald-950 p-6 text-center">
      <h1 className="text-4xl font-black">Dice</h1>
      <p>
        {wins} wins · {losses} losses
      </p>
      <div className="my-14 border-t-8 border-emerald-800 pt-12 text-8xl">
        <div className={rolling ? "throw" : ""}>
          {dice.map((d) => String.fromCodePoint(9855 + d)).join(" ")}
        </div>
      </div>
      <p role="status">{message}</p>
      <button
        onClick={toss}
        disabled={rolling}
        className="mt-5 rounded-full bg-white px-6 py-3 font-bold text-black"
      >
        Throw dice
      </button>
      <style jsx>{`
        @keyframes toss {
          0% {
            transform: translateY(32px);
          }
          65% {
            transform: translateY(-60px) rotate(350deg) scale(0.7);
          }
          100% {
            transform: rotate(720deg);
          }
        }
        .throw {
          animation: toss 0.55s ease-out;
        }
      `}</style>
    </div>
  );
}
export default function Games({ name }: { name: string }) {
  const [open, show] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) modal.current?.showModal();
  }, [open]);
  return (
    <>
      <button
        onClick={() => show(true)}
        className="mt-5 flex w-full items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-lg font-bold capitalize"
      >
        {name}
        <span className="rounded-full bg-scrolls-gold px-5 py-1.5 text-sm text-black">Play</span>
      </button>
      {open && (
        <dialog
          ref={modal}
          onClose={() => show(false)}
          className="fixed inset-0 m-auto h-[100dvh] max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black"
        >
          <div className="relative mx-auto flex min-h-full max-w-xl items-center justify-center">
            <button
              aria-label="Exit game"
              className="absolute left-3 top-4 z-10 rounded-full bg-black/60 p-3"
              onClick={() => modal.current?.close()}
            >
              <X />
            </button>
            {name === "runna" ? <Runna /> : name === "dice" ? <Dice /> : <Table chess={name === "chess"} />}
          </div>
        </dialog>
      )}
    </>
  );
}
