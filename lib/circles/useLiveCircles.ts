"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleWebError } from "@/lib/circles/api";
import { readFreshSession, readSession } from "@/lib/auth/session";
import { browserSupabaseClient, type ScrollsRealtimeChannel } from "@/lib/realtime/supabase";
import type { AuthSession } from "@/lib/types/scrolls";

type LiveState<T> =
  | { status: "loading" | "login" | "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; viewerID: string; data: T };

export function useLiveCircles<T>(load: (session: AuthSession, signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<LiveState<T>>({ status: "loading" });
  const requestRefresh = useRef<() => void>(() => {});
  const refresh = useCallback(() => requestRefresh.current(), []);

  useEffect(() => {
    const client = browserSupabaseClient();
    let stopped = false;
    let viewerID = readSession()?.user.id;
    let generation = 0;
    let channel: ScrollsRealtimeChannel | undefined;
    let channelToken: string | undefined;
    let subscribed = false;
    let controller: AbortController | undefined;
    let timer: number | undefined;
    let pending = false;

    const removeChannel = () => {
      const previous = channel;
      channel = undefined;
      channelToken = undefined;
      subscribed = false;
      if (previous) void client?.removeChannel(previous);
    };

    async function subscribe(session: AuthSession, version: number) {
      if (!client || channelToken === session.token) return;
      channelToken = session.token;
      try {
        await client.realtime.setAuth(session.token);
      } catch {
        if (channelToken === session.token) channelToken = undefined;
        return;
      }
      if (stopped || generation !== version || viewerID !== readSession()?.user.id || channel) return;
      const next = client.channel("circles-web:" + session.user.id, { config: { private: true } });
      channel = next;
      next.on("broadcast", { event: "changed" }, queueRefresh).subscribe((status) => {
        if (stopped || channel !== next) return;
        subscribed = status === "SUBSCRIBED";
        if (subscribed) queueRefresh();
      });
    }

    async function reload() {
      if (stopped) return;
      if (controller) {
        pending = true;
        return;
      }
      const active = new AbortController();
      const version = generation;
      controller = active;
      const isCurrent = () => !stopped && generation === version && !active.signal.aborted &&
        viewerID === readSession()?.user.id;
      try {
        const session = await readFreshSession();
        if (!isCurrent()) return;
        if (!session?.token) {
          removeChannel();
          setState({ status: "login" });
          return;
        }
        void subscribe(session, version);
        const data = await load(session, active.signal);
        if (isCurrent()) setState({ status: "ready", viewerID: session.user.id, data });
      } catch (error) {
        if (!isCurrent()) return;
        if (error instanceof CircleWebError && error.status === 404) setState({ status: "missing" });
        else if (error instanceof CircleWebError && error.status === 401) setState({ status: "login" });
        else setState((previous) => previous.status === "ready"
          ? previous
          : { status: "error", message: error instanceof Error ? error.message : "Circles couldn’t load." });
      } finally {
        if (controller === active) {
          controller = undefined;
          if (pending) {
            pending = false;
            queueRefresh();
          }
        }
      }
    }

    function queueRefresh() {
      if (stopped || timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        void reload();
      }, 150);
    }

    function accountChanged() {
      const next = readSession()?.user.id;
      if (next === viewerID) return;
      viewerID = next;
      generation++;
      controller?.abort();
      controller = undefined;
      pending = false;
      removeChannel();
      setState({ status: next ? "loading" : "login" });
      queueRefresh();
    }

    requestRefresh.current = queueRefresh;
    setState({ status: "loading" });
    void reload();
    // Resynchronize even when an individual signal is lost or Realtime is unavailable.
    const poll = window.setInterval(() => {
      if (!document.hidden && (!subscribed || Date.now() - lastPoll >= 30_000)) {
        lastPoll = Date.now();
        queueRefresh();
      }
    }, 5_000);
    let lastPoll = Date.now();
    const visibilityChanged = () => { if (!document.hidden) queueRefresh(); };
    window.addEventListener("scrolls-session-changed", accountChanged);
    window.addEventListener("storage", accountChanged);
    window.addEventListener("focus", queueRefresh);
    window.addEventListener("online", queueRefresh);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      stopped = true;
      controller?.abort();
      if (timer !== undefined) window.clearTimeout(timer);
      window.clearInterval(poll);
      removeChannel();
      window.removeEventListener("scrolls-session-changed", accountChanged);
      window.removeEventListener("storage", accountChanged);
      window.removeEventListener("focus", queueRefresh);
      window.removeEventListener("online", queueRefresh);
      document.removeEventListener("visibilitychange", visibilityChanged);
      requestRefresh.current = () => {};
    };
  }, [load]);

  return { state, refresh };
}
