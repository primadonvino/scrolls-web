"use client";

import { ArrowUpRight, MessageCircle, PenSquare, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { SiteHeader } from "@/components/SiteHeader";
import { fetchCircleInbox } from "@/lib/circles/api";
import { useLiveCircles } from "@/lib/circles/useLiveCircles";
import { circlePreviewLabel, circleTitle } from "@/lib/circles/preview";
import type { ScrollsCircle } from "@/lib/types/scrolls";
import { CircleCompose } from "./CircleCompose";

export default function CirclesPage() {
  const { state, refresh } = useLiveCircles(fetchCircleInbox);
  const [composing, setComposing] = useState(false);

  return (
    <div>
      <SiteHeader />
      <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <div className="my-6 flex items-center justify-between gap-3">
          <h1 className="text-4xl font-black tracking-tight">Circles</h1>
          {state.status === "ready" ? (
            <button type="button" onClick={() => setComposing(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-scrolls-blue px-4 text-sm font-bold text-white hover:brightness-110">
              <PenSquare size={18} aria-hidden /> New message
            </button>
          ) : null}
        </div>
        {state.status === "loading" ? <p className="text-white/60">Loading circles…</p> : null}
        {state.status === "login" ? (
          <div className="scrolls-glass rounded-3xl p-6">
            <p className="text-white/65">Log in to see your circles.</p>
            <Link href="/login" className="mt-5 inline-block rounded-full bg-white px-5 py-3 text-sm font-bold text-black">Log in</Link>
          </div>
        ) : null}
        {state.status === "error" ? (
          <div className="space-y-3">
            <p role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-red-200">{state.message}</p>
            <button type="button" onClick={refresh} className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold">Try again</button>
          </div>
        ) : null}
        {state.status === "ready" ? (
          <>
            <Inbox key={state.viewerID} circles={state.data} viewerID={state.viewerID} />
            {composing ? <CircleCompose key={state.viewerID} viewerID={state.viewerID} onClose={() => setComposing(false)} /> : null}
          </>
        ) : null}
      </section>
    </div>
  );
}

function Inbox({ circles, viewerID }: { circles: ScrollsCircle[]; viewerID: string }) {
  const [folder, setFolder] = useState<"inbox" | "requests">("inbox");
  const [query, setQuery] = useState("");
  const filtered = circles.filter((circle) => Boolean(circle.requestState) === (folder === "requests")).filter((circle) => {
    const names = (circle.members ?? []).filter(({ user }) => user.id !== viewerID)
      .flatMap(({ user }) => [user.username, user.displayName, user.display_name]);
    return [circleTitle(circle, viewerID), ...names].some((name) => name?.toLowerCase().includes(query.trim().toLowerCase()));
  });
  const incoming = circles.filter((circle) => circle.requestState === "incoming").length;

  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.025]">
      <div className="space-y-4 border-b border-white/10 p-4">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-black/35 p-1" role="group" aria-label="Conversation folders">
          {(["inbox", "requests"] as const).map((tab) => (
            <button key={tab} type="button" aria-pressed={folder === tab} onClick={() => setFolder(tab)} className={`rounded-full px-3 py-2 text-sm font-bold ${folder === tab ? "bg-white/12 text-white" : "text-white/60 hover:text-white"}`}>
              {tab === "inbox" ? "Inbox" : "Requests"}
              {tab === "requests" && incoming > 0 ? <span className="ml-2 rounded-full bg-scrolls-blue px-2 py-0.5 text-xs text-white">{incoming}</span> : null}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 focus-within:border-scrolls-blue">
          <Search size={18} className="shrink-0 text-white/45" aria-hidden />
          <input type="search" aria-label="Search conversations" placeholder="Search conversations" value={query} onChange={(event) => setQuery(event.currentTarget.value)} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-white/45" />
        </label>
      </div>
      {filtered.length ? (
        <ul className="divide-y divide-white/[0.06]">
          {filtered.map((circle) => <li key={circle.id}><CircleRow circle={circle} viewerID={viewerID} /></li>)}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 px-5 py-12 text-center text-sm text-white/60">
          <MessageCircle size={25} aria-hidden />
          <p>{query.trim() ? "No matching conversations" : folder === "requests" ? "No message requests" : "No conversations yet"}</p>
        </div>
      )}
    </div>
  );
}

function CircleRow({ circle, viewerID }: { circle: ScrollsCircle; viewerID: string }) {
  const members = (circle.members ?? []).filter((member) => member.user.id !== viewerID);
  const last = circle.messages?.at(-1);
  const when = formatWhen(last?.createdAt ?? circle.createdAt);

  return (
    <Link href={`/circles/${circle.id}`} className="flex min-h-[78px] items-center gap-3 px-4 py-3 hover:bg-white/[0.06]">
      <div className="flex shrink-0 -space-x-3">
        {members.length ? members.slice(0, 2).map((member) => <Avatar key={member.id} user={member.user} size={42} />) : <Avatar size={42} />}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`truncate ${circle.unread ? "font-black" : "font-semibold"}`}>{circleTitle(circle, viewerID)}</p>
        <p className={`truncate text-sm ${circle.unread ? "text-white/80" : "text-white/55"}`}>
          {circle.requestState === "outgoing" ? "Waiting for response · " : ""}{circlePreviewLabel(last, viewerID)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-xs text-white/50">
        {when ? <time dateTime={last?.createdAt ?? circle.createdAt}>{when}</time> : null}
        {circle.unread ? <span className="h-2 w-2 rounded-full bg-scrolls-blue" role="img" aria-label="Unread" /> : <ArrowUpRight size={15} aria-hidden />}
      </div>
    </Link>
  );
}

function formatWhen(iso?: string): string | null {
  const date = iso ? new Date(iso) : null;
  if (!date || !Number.isFinite(date.getTime())) return null;
  if (Date.now() - date.getTime() < 86_400_000) return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
