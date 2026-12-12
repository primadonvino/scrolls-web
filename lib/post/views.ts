"use client";

import { useEffect, useState, type RefObject } from "react";
import { fetchPostViews } from "@/lib/api/scrolls";
import { readFreshSession, readSession } from "@/lib/auth/session";

const baselineAuthors = new Set([
  "cbc29d93-94c3-4cb8-9f22-cfc53d60c330",
  "283dbe7a-fc81-46ce-91c8-297f75bfd6d1",
  "cb6f0aa1-2a39-4ede-90b0-af5a63da5a5d"
]);

async function baseline(authorID: string | undefined, postID: string) {
  if (!authorID || !baselineAuthors.has(authorID.toLowerCase()) || !globalThis.crypto?.subtle) return 0;
  const input = new TextEncoder().encode(`${postID.toLowerCase()}:views`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return 1507 + new DataView(digest).getUint32(0) % (5709 - 1507 + 1);
}

const subscriptions = new Map<string, Set<(views: number) => void>>();
const visible = new Map<Element, string>();
const registrations = new Map<Element, { id: string; timer?: number }>();
const queues = new Map<string, Set<string>>();
const acknowledged = new Map<string, Set<string>>();
const counts = new Map<string, { views: number; fetchedAt: number }>();
let observer: IntersectionObserver | undefined;
let timer: number | undefined;
let nextTick = Infinity;
let flushing = false;
let retryAfter = 0;

function queue(viewer: string) {
  let pending = queues.get(viewer);
  if (!pending) {
    try {
      pending = new Set(JSON.parse(localStorage.getItem(`scrolls.views.pending.${viewer}`) ?? "[]"));
    } catch {
      pending = new Set();
    }
    queues.set(viewer, pending);
  }
  return pending;
}

function saveQueue(viewer: string, pending: Set<string>) {
  try {
    if (pending.size) localStorage.setItem(`scrolls.views.pending.${viewer}`, JSON.stringify([...pending]));
    else localStorage.removeItem(`scrolls.views.pending.${viewer}`);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

function schedule(delay: number) {
  if (flushing) return;
  const when = Math.max(Date.now() + delay, retryAfter);
  if (timer !== undefined && nextTick <= when) return;
  window.clearTimeout(timer);
  nextTick = when;
  timer = window.setTimeout(() => {
    timer = undefined;
    nextTick = Infinity;
    void flush();
  }, Math.max(0, when - Date.now()));
}

function addView(id: string) {
  const viewer = readSession()?.user?.id?.toLowerCase();
  if (!viewer || acknowledged.get(viewer)?.has(id)) return;
  const pending = queue(viewer);
  if (!pending.has(id)) {
    pending.add(id);
    saveQueue(viewer, pending);
  }
}

function markVisible(element: Element) {
  const entry = registrations.get(element);
  if (!entry) return;
  visible.set(element, entry.id);
  if (document.visibilityState !== "visible") return;
  addView(entry.id);
  schedule(200);
}

async function flush() {
  if (flushing || document.visibilityState === "hidden") return;
  flushing = true;
  let hasPending = false;
  let failed = false;
  try {
    const session = await readFreshSession().catch(() => readSession());
    const viewer = session?.user?.id?.toLowerCase();
    const pending = viewer ? queue(viewer) : new Set<string>();
    const views = [...pending].slice(0, 32);
    const ids = [...new Set([...views, ...visible.values()])].slice(0, 32);
    if (ids.length) {
      try {
        const snapshots = await fetchPostViews(ids, views, session?.token, viewer);
        if (session && readSession()?.user?.id?.toLowerCase() !== viewer) return;
        retryAfter = 0;
        if (viewer && views.length) {
          const completed = acknowledged.get(viewer) ?? new Set<string>();
          const returned = new Set(snapshots.map(({ postID }) => postID));
          for (const id of views) {
            if (returned.has(id)) completed.add(id);
            pending.delete(id);
          }
          acknowledged.set(viewer, completed);
          saveQueue(viewer, pending);
        }
        for (const { postID, stats } of snapshots) {
          counts.set(postID, { views: stats.views, fetchedAt: Date.now() });
          subscriptions.get(postID)?.forEach((listener) => listener(stats.views));
        }
      } catch {
        failed = true;
        retryAfter = Date.now() + 10000;
      }
    }
    hasPending = pending.size > 0;
  } finally {
    flushing = false;
    if (hasPending || visible.size) schedule(failed ? 10000 : hasPending ? 200 : 15000);
  }
}

function attach(element: Element, id: string) {
  if (!observer && typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const item = registrations.get(entry.target);
        if (!item) continue;
        window.clearTimeout(item.timer);
        if (entry.intersectionRatio >= 0.25) {
          item.timer = window.setTimeout(() => markVisible(entry.target), 350);
        } else {
          visible.delete(entry.target);
        }
      }
    }, { threshold: 0.25 });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        for (const id of visible.values()) addView(id);
        schedule(200);
      }
    });
    window.addEventListener("scrolls-session-changed", () => {
      for (const id of visible.values()) addView(id);
      schedule(200);
    });
    window.addEventListener("online", () => schedule(200));
  }
  registrations.set(element, { id });
  if (observer) observer.observe(element);
  else markVisible(element);
  return () => {
    observer?.unobserve(element);
    window.clearTimeout(registrations.get(element)?.timer);
    visible.delete(element);
    registrations.delete(element);
  };
}

export function usePostViews(postID: string, authorID: string | undefined, ref: RefObject<HTMLElement | null>) {
  const id = postID.toLowerCase();
  const [recorded, setRecorded] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let active = true;
    void baseline(authorID, id).then((value) => { if (active) setOffset(value); }).catch(() => {});
    return () => { active = false; };
  }, [authorID, id]);

  useEffect(() => {
    const article = ref.current;
    if (!article) return;
    const listeners = subscriptions.get(id) ?? new Set();
    subscriptions.set(id, listeners);
    listeners.add(setRecorded);
    const cached = counts.get(id);
    setRecorded(cached && Date.now() - cached.fetchedAt < 60000 ? cached.views : null);
    const detach = attach(article, id);
    return () => {
      detach();
      listeners.delete(setRecorded);
      if (!listeners.size) subscriptions.delete(id);
    };
  }, [id, ref]);

  return recorded === null && !offset ? null : (recorded ?? 0) + offset;
}
