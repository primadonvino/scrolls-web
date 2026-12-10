"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readFreshSession, readSession } from "@/lib/auth/session";
import { listCircleTyping, setCircleTyping } from "@/lib/circles/api";

export function useCircleTyping(circleID: string, viewerID: string, enabled: boolean) {
  const [peers, setPeers] = useState<string[]>([]);
  const lastInput = useRef(0);
  const publish = useRef<() => void>(() => {});
  const noteTyping = useCallback((hasText: boolean) => {
    const wasTyping = Date.now() - lastInput.current < 3_000;
    lastInput.current = hasText ? Date.now() : 0;
    if (!wasTyping || !hasText) publish.current();
  }, []);

  useEffect(() => {
    lastInput.current = 0;
    setPeers([]);
    if (!enabled) return;
    const active = new AbortController();
    let sending = false;
    let sent = false;
    let lastSentAt = 0;
    let fetching = false;
    const wantsTyping = () => !document.hidden && Date.now() - lastInput.current < 3_000;

    async function updatePresence() {
      const wants = wantsTyping();
      if (sending || (wants === sent && (!wants || Date.now() - lastSentAt < 2_800))) return;
      sending = true;
      try {
        const session = await readFreshSession();
        if (active.signal.aborted || session?.user.id !== viewerID) return;
        const latest = wantsTyping();
        if (latest || sent) {
          // Record the value before awaiting so cleanup also clears an in-flight signal.
          sent = latest;
          lastSentAt = Date.now();
          await setCircleTyping(session, circleID, latest, active.signal);
        }
      } catch {
        // Presence expires automatically after a few seconds.
      } finally {
        sending = false;
      }
    }

    async function reloadPeers() {
      if (fetching || document.hidden) return;
      fetching = true;
      try {
        const session = await readFreshSession();
        if (active.signal.aborted || session?.user.id !== viewerID) return;
        const ids = await listCircleTyping(session, circleID, active.signal);
        if (!active.signal.aborted) setPeers(ids);
      } catch {
        if (!active.signal.aborted) setPeers([]);
      } finally {
        fetching = false;
      }
    }

    publish.current = () => { void updatePresence(); };
    void reloadPeers();
    const beat = window.setInterval(() => { void updatePresence(); void reloadPeers(); }, 1_600);
    const visibilityChanged = () => { void updatePresence(); void reloadPeers(); };
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      publish.current = () => {};
      window.clearInterval(beat);
      document.removeEventListener("visibilitychange", visibilityChanged);
      active.abort();
      const session = readSession();
      if (sent && session?.user.id === viewerID) void setCircleTyping(session, circleID, false).catch(() => {});
    };
  }, [circleID, viewerID, enabled]);

  return { peers, noteTyping };
}
