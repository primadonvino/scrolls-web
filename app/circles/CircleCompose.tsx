"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { searchUsers } from "@/lib/api/scrolls";
import { readFreshSession } from "@/lib/auth/session";
import { startCircleConversation } from "@/lib/circles/api";
import { memberName } from "@/lib/circles/preview";
import type { ScrollsUser } from "@/lib/types/scrolls";

export function CircleCompose({ viewerID, onClose }: { viewerID: string; onClose: () => void }) {
  const router = useRouter();
  const modal = useRef<HTMLDialogElement>(null);
  const activeSend = useRef<AbortController | null>(null);
  const pending = useRef<{ recipient: string; text: string; id: string } | null>(null);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<ScrollsUser[]>([]);
  const [recipient, setRecipient] = useState<ScrollsUser>();
  const [draft, setDraft] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const handle = query.trim().replace(/^@/, "");
  const remaining = 320 - [...draft.trim()].length;

  useEffect(() => {
    modal.current?.showModal();
    return () => activeSend.current?.abort();
  }, []);

  useEffect(() => {
    setOptions([]);
    setSearchError("");
    setSearching(!recipient && handle.length >= 2);
    if (handle.length < 2 || recipient) return;
    const active = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const session = await readFreshSession();
        if (active.signal.aborted || session?.user.id !== viewerID) return;
        const matches = await searchUsers(handle, session.token, active.signal);
        if (!active.signal.aborted) setOptions(matches.filter((user) => user.id !== viewerID).slice(0, 8));
      } catch {
        if (!active.signal.aborted) setSearchError("Accounts couldn’t load. Try another search.");
      } finally {
        if (!active.signal.aborted) setSearching(false);
      }
    }, 230);
    return () => { window.clearTimeout(timer); active.abort(); };
  }, [handle, recipient, viewerID]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!recipient || !text || remaining < 0 || activeSend.current) return;
    const current = pending.current;
    const id = current?.recipient === recipient.id && current.text === text ? current.id : crypto.randomUUID();
    pending.current = { recipient: recipient.id, text, id };
    const active = new AbortController();
    activeSend.current = active;
    setBusy(true);
    setError("");
    try {
      const session = await readFreshSession();
      if (active.signal.aborted) return;
      if (session?.user.id !== viewerID) throw new Error("Sign in again to send a message.");
      const { circleID } = await startCircleConversation(session, recipient.id, id, text, active.signal);
      if (!active.signal.aborted) { router.push(`/circles/${circleID}`); onClose(); }
    } catch (reason) {
      if (!active.signal.aborted) setError(reason instanceof Error ? reason.message : "Your message couldn’t be sent.");
    } finally {
      activeSend.current = null;
      if (!active.signal.aborted) setBusy(false);
    }
  }

  return (
    <dialog ref={modal} aria-labelledby="circle-compose-title" onCancel={(event) => { event.preventDefault(); onClose(); }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-white/15 bg-[#18181c] p-5 text-white shadow-2xl backdrop:bg-black/65">
      <form onSubmit={send} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="circle-compose-title" className="text-xl font-bold">New message</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"><X size={20} aria-hidden /></button>
        </div>
        {recipient ? (
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 p-3">
            <Avatar user={recipient} size={36} />
            <span className="min-w-0 flex-1 truncate font-semibold">{memberName(recipient)}</span>
            <button type="button" disabled={busy} onClick={() => { setRecipient(undefined); setError(""); }} className="text-sm font-bold text-scrolls-blue">Change</button>
          </div>
        ) : (
          <>
            <label className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/30 px-3 focus-within:border-scrolls-blue">
              <Search size={18} aria-hidden className="text-white/50" />
              <input type="search" aria-label="Find an account" autoFocus value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Find an account" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-white/55" />
            </label>
            {searching ? <p role="status" className="text-sm text-white/65">Searching…</p> : null}
            {searchError ? <p role="alert" className="text-sm text-red-300">{searchError}</p> : null}
            {!searching && !searchError && handle.length >= 2 && options.length === 0 ? <p className="text-sm text-white/65">No matching accounts</p> : null}
            <ul className="max-h-52 overflow-y-auto">
              {options.map((user) => <li key={user.id}>
                <button type="button" onClick={() => setRecipient(user)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/10">
                  <Avatar user={user} size={36} />
                  <span className="min-w-0"><span className="block truncate font-semibold">{memberName(user)}</span><span className="block truncate text-sm text-white/55">@{user.username}</span></span>
                </button>
              </li>)}
            </ul>
          </>
        )}
        {recipient ? (
          <>
            <textarea aria-label="First message" rows={3} value={draft} disabled={busy} onChange={(event) => { setDraft(event.currentTarget.value); setError(""); }} placeholder="Write a message…" className="w-full resize-none rounded-2xl border border-white/15 bg-white/5 p-3 text-sm outline-none focus:border-scrolls-blue" />
            {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}
            <div className="flex items-center justify-end gap-3">
              {remaining < 30 ? <span className="text-xs text-white/65">{remaining < 0 ? "Message is too long" : `${remaining} characters left`}</span> : null}
              <button type="submit" disabled={busy || !draft.trim() || remaining < 0} className="rounded-full bg-scrolls-blue px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy ? "Sending…" : "Send"}</button>
            </div>
          </>
        ) : null}
      </form>
    </dialog>
  );
}
