"use client";

import { ArrowLeft, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, use, useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { SiteHeader } from "@/components/SiteHeader";
import { CircleWebError, type CircleCursor, type CircleThreadPage as ThreadPage, fetchCircleThread, markCircleRead, respondToCircleRequest, sendCircleText } from "@/lib/circles/api";
import { useLiveCircles } from "@/lib/circles/useLiveCircles";
import { readFreshSession } from "@/lib/auth/session";
import { circlePreview, circleTitle, circleVoiceDurationSeconds, circleVoiceURL, memberName, readableText } from "@/lib/circles/preview";
import type { AuthSession, ScrollsCircleMessage } from "@/lib/types/scrolls";
import { useCircleTyping } from "@/lib/circles/useCircleTyping";
import { CircleSharedPost } from "./CircleSharedPost";

export default function CircleThreadPage({ params }: { params: Promise<{ circleId: string }> }) {
  const { circleId } = use(params);
  const load = useCallback((session: AuthSession, signal: AbortSignal) => (
    fetchCircleThread(session, circleId, signal)
  ), [circleId]);
  const { state, refresh } = useLiveCircles(load);

  return (
    <div>
      <SiteHeader />
      <section className="mx-auto max-w-3xl px-4 pb-28 sm:px-6">
        <Link href="/circles" className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-scrolls-blue"><ArrowLeft size={17} aria-hidden /> Circles</Link>

        {state.status === "loading" ? <p className="mt-6 text-white/55">Loading…</p> : null}

        {state.status === "login" ? (
          <div className="scrolls-glass mt-6 rounded-[1.8rem] p-6">
            <p className="text-white/62">Log in to view this circle.</p>
            <Link href="/login" className="mt-5 inline-block rounded-full bg-white px-5 py-3 text-sm font-black text-black">Log in</Link>
          </div>
        ) : null}

        {state.status === "error" ? (
          <div className="mt-6 space-y-3">
            <p className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-red-200">{state.message}</p>
            <button type="button" onClick={refresh} className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold">Try again</button>
          </div>
        ) : null}

        {state.status === "missing" ? (
          <p className="mt-6 text-white/55">This circle isn&rsquo;t available on the web.</p>
        ) : null}

        {state.status === "ready" && state.data.circle.id === circleId ? (
          <Thread key={state.viewerID + ":" + circleId} page={state.data} selfId={state.viewerID} onRefresh={refresh} />
        ) : null}
      </section>
    </div>
  );
}

function Thread({ page, selfId, onRefresh }: { page: ThreadPage; selfId: string; onRefresh: () => void }) {
  const { circle } = page;
  const router = useRouter();
  const { peers: typingPeers, noteTyping } = useCircleTyping(circle.id, selfId, !circle.requestState);
  const response = useRef<AbortController | null>(null);
  const confirmedRead = useRef<string | undefined>(undefined);
  const [responding, setResponding] = useState(false);
  const [requestError, setRequestError] = useState("");
  const draftID = useRef<{ text: string; id: string } | null>(null);
  const sending = useRef<AbortController | null>(null);
  const openingHistory = useRef<AbortController | null>(null);
  const latestMessage = useRef<HTMLDivElement>(null);
  const positionedThread = useRef(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [olderMessages, setOlderMessages] = useState<ScrollsCircleMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<CircleCursor | null | undefined>(undefined);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const remaining = 320 - [...draft.trim()].length;
  const next = olderCursor === undefined ? page.next : olderCursor;

  const others = (circle.members ?? []).filter((m) => m.user.id !== selfId);
  const title = circleTitle(circle, selfId);
  const typingNames = others.filter(({ user }) => typingPeers.includes(user.id)).map(({ user }) => memberName(user));
  const byID = new Map([...olderMessages, ...(circle.messages ?? [])].map((message) => [message.id, message]));
  const now = Date.now();
  const messages = [...byID.values()].filter((message) => !message.expiresAt || Date.parse(message.expiresAt) > now);
  const lastMessageID = messages.at(-1)?.id;

  useEffect(() => {
    const marker = latestMessage.current;
    if (marker && (!positionedThread.current || marker.getBoundingClientRect().top - window.innerHeight < 180)) {
      positionedThread.current = true;
      marker.scrollIntoView({ block: "end" });
    }
  }, [lastMessageID]);

  useEffect(() => {
    const marker = latestMessage.current;
    if (!marker || !circle.unread || !lastMessageID || confirmedRead.current === lastMessageID) return;
    const active = new AbortController();
    let visible = false;
    let recording = false;
    async function markIfVisible() {
      if (recording || !visible || document.hidden) return;
      recording = true;
      try {
        const session = await readFreshSession();
        if (active.signal.aborted || session?.user.id !== selfId || !lastMessageID) return;
        await markCircleRead(session, circle.id, lastMessageID, active.signal);
        if (!active.signal.aborted) confirmedRead.current = lastMessageID;
      } catch {
        // Retry when the user returns to the thread.
      } finally {
        recording = false;
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      void markIfVisible();
    }, { rootMargin: "0px 0px -75px 0px" });
    const onVisibility = () => { void markIfVisible(); };
    observer.observe(marker);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { observer.disconnect(); active.abort(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [circle.id, circle.unread, lastMessageID, selfId]);

  useEffect(() => () => {
    sending.current?.abort();
    openingHistory.current?.abort();
    response.current?.abort();
  }, []);

  async function respond(action: "accept" | "decline") {
    if (response.current) return;
    const active = new AbortController();
    response.current = active;
    setResponding(true);
    setRequestError("");
    try {
      const session = await readFreshSession();
      if (active.signal.aborted) return;
      if (session?.user.id !== selfId) { onRefresh(); return; }
      await respondToCircleRequest(session, circle.id, action, active.signal);
      if (active.signal.aborted) return;
      if (action === "decline") router.replace("/circles");
      else onRefresh();
    } catch (error) {
      if (!active.signal.aborted) setRequestError(error instanceof Error ? error.message : "The request couldn’t be updated.");
    } finally {
      response.current = null;
      if (!active.signal.aborted) setResponding(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || remaining < 0 || sending.current || circle.requestState) return;
    if (draftID.current?.text !== text) draftID.current = { text, id: crypto.randomUUID() };
    const active = new AbortController();
    sending.current = active;
    noteTyping(false);
    setBusy(true);
    setSendError(null);
    try {
      const session = await readFreshSession();
      if (active.signal.aborted) return;
      if (!session?.token || session.user.id !== selfId) {
        onRefresh();
        return;
      }
      await sendCircleText(session, circle.id, draftID.current.id, text, active.signal);
      if (active.signal.aborted) return;
      draftID.current = null;
      setDraft("");
      onRefresh();
    } catch (error) {
      if (active.signal.aborted) return;
      setSendError(error instanceof Error ? error.message : "Message couldn’t be sent. Try again.");
      if (error instanceof CircleWebError && [401, 404].includes(error.status)) onRefresh();
    } finally {
      if (!active.signal.aborted) {
        sending.current = null;
        setBusy(false);
      }
    }
  }

  async function loadOlder() {
    if (!next || openingHistory.current) return;
    const active = new AbortController();
    openingHistory.current = active;
    setLoadingOlder(true);
    setHistoryError(null);
    try {
      const session = await readFreshSession();
      if (active.signal.aborted) return;
      if (!session?.token || session.user.id !== selfId) {
        onRefresh();
        return;
      }
      const older = await fetchCircleThread(session, circle.id, active.signal, next);
      if (active.signal.aborted) return;
      setOlderMessages((current) => [...(older.circle.messages ?? []), ...current]);
      setOlderCursor(older.next);
    } catch (error) {
      if (active.signal.aborted) return;
      setHistoryError(error instanceof Error ? error.message : "Older messages couldn’t load.");
      if (error instanceof CircleWebError && [401, 404].includes(error.status)) onRefresh();
    } finally {
      if (!active.signal.aborted) {
        openingHistory.current = null;
        setLoadingOlder(false);
      }
    }
  }

  return (
    <div className="mt-3">
      <div className="mb-5 flex items-center gap-3 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
        <div className="flex -space-x-2">
          {others.slice(0, 3).map(({ id, user }) => (
            user.username ? <Link href={`/user/${encodeURIComponent(user.username)}`} key={id} aria-label={`View ${memberName(user)}’s profile`}><Avatar user={user} size={42} /></Link>
              : <Avatar key={id} user={user} size={42} />
          ))}
          {!others.length ? <Avatar size={42} /> : null}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-black sm:text-2xl">{title}</h1>
          <p className="truncate text-sm text-white/60">
            {circle.direct || circle.requestState ? (others[0]?.user.username ? `@${others[0].user.username}` : "Direct message") : `${(circle.members ?? []).length} members`}
          </p>
        </div>
      </div>

      {next ? (
        <button type="button" onClick={loadOlder} disabled={loadingOlder} className="mb-4 block w-full rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-white/75 disabled:opacity-50">
          {loadingOlder ? "Loading…" : "Load earlier messages"}
        </button>
      ) : null}
      {historyError ? <p role="alert" className="mb-4 text-sm text-red-300">{historyError}</p> : null}
      {messages.length === 0 ? <p className="text-white/45">No messages yet.</p> : null}
      <div role="log" aria-label="Conversation" className="space-y-3">
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} selfId={selfId} />
        ))}
      </div>
      {typingNames.length ? <p role="status" className="mt-3 text-sm text-white/60">{typingNames.length === 1 ? `${typingNames[0]} is typing…` : `${typingNames.join(", ")} are typing…`}</p> : null}
      <div ref={latestMessage} className="h-px scroll-mb-28" />

      {circle.requestState ? (
        <div className="my-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <p className="font-semibold">{circle.requestState === "incoming" ? "Message request" : "Waiting for a response"}</p>
          <p className="mt-1 text-sm text-white/65">{circle.requestState === "incoming" ? "Accept to reply in this conversation." : "You can send more messages after they accept."}</p>
          {requestError ? <p role="alert" className="mt-2 text-sm text-red-300">{requestError}</p> : null}
          {circle.requestState === "incoming" ? (
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={responding} onClick={() => void respond("accept")} className="rounded-full bg-scrolls-blue px-4 py-2 text-sm font-bold disabled:opacity-50">Accept</button>
              <button type="button" disabled={responding} onClick={() => void respond("decline")} className="rounded-full border border-white/20 px-4 py-2 text-sm font-bold disabled:opacity-50">Decline</button>
            </div>
          ) : null}
        </div>
      ) : <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-scrolls-black/90 backdrop-blur-xl">
        <form onSubmit={submit} className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          {sendError ? <p role="alert" className="mb-2 text-sm text-red-300">{sendError}</p> : null}
          <div className="flex items-end gap-2">
            <textarea
              aria-label="Message"
              aria-describedby={remaining < 40 ? "circle-message-remaining" : undefined}
              placeholder="Message…"
              rows={2}
              value={draft}
              disabled={busy}
              onChange={(event) => {
                const nextDraft = event.currentTarget.value;
                setDraft(nextDraft);
                noteTyping(Boolean(nextDraft.trim()));
                setSendError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              className="min-w-0 flex-1 resize-none rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-white/45 focus:border-scrolls-blue focus:outline-none"
            />
            <button type="submit" disabled={busy || !draft.trim() || remaining < 0} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-scrolls-blue px-4 text-sm font-bold text-white disabled:opacity-45">
              <Send size={16} aria-hidden /> {busy ? "Sending…" : "Send"}
            </button>
          </div>
          {remaining < 40 ? (
            <p id="circle-message-remaining" className="mt-1 text-xs text-white/60">
              {remaining < 0 ? "Message is too long." : remaining + " characters left"}
            </p>
          ) : null}
        </form>
      </div>}
    </div>
  );
}

function MessageBubble({ message, selfId }: { message: ScrollsCircleMessage; selfId: string }) {
  const preview = circlePreview(message);
  const mine = message.user.id === selfId;
  const caption = preview.kind === "post" ? readableText(message.encryptedText)?.trim() : null;
  const when = message.createdAt ? new Date(message.createdAt) : null;
  const time = when && !Number.isNaN(when.getTime())
    ? when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : null;
  const align = mine ? "items-end" : "items-start";
  const bubble = mine ? "bg-scrolls-blue text-white" : "bg-white/[0.06] text-white";

  return (
    <div className={`flex flex-col gap-1 ${align}`}>
      {!mine ? <p className="px-1 text-xs font-bold text-white/45">{memberName(message.user)}</p> : null}
      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${bubble}`}>
        {preview.kind === "text" ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-6">{preview.text}</p>
        ) : null}
        {preview.kind === "voice" ? <VoiceMessage message={message} /> : null}
        {preview.kind === "post" && message.sharedPostID ? (
          <>
            <CircleSharedPost postID={message.sharedPostID} viewerID={selfId} />
            {caption && !caption.startsWith("[CIRCLE_") ? <p className="mt-2 whitespace-pre-wrap break-words text-sm">{caption}</p> : null}
          </>
        ) : null}
        {preview.kind === "photo" ? <a href="scrolls://circles" className="text-sm text-white/80 underline">Open photo in Scrolls</a> : null}
        {preview.kind === "encrypted" ? (
          <p className="text-sm text-white/70">🔒 Encrypted — open in the Scrolls app</p>
        ) : null}
        {preview.kind === "empty" ? <p className="text-sm text-white/50">—</p> : null}
      </div>
      {time ? <p className="px-1 text-[11px] text-white/35">{time}</p> : null}
    </div>
  );
}

function VoiceMessage({ message }: { message: ScrollsCircleMessage }) {
  const url = circleVoiceURL(message);
  const seconds = circleVoiceDurationSeconds(message);
  const label = seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : null;

  if (!url) {
    return <p className="text-sm text-white/70">🎤 Voice message (unavailable)</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <span>🎤 Voice message</span>
        {label ? <span className="text-white/60">{label}</span> : null}
      </div>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio controls preload="none" src={url} className="mt-1 h-9 w-full" />
    </div>
  );
}
