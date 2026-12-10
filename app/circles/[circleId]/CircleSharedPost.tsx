"use client";

import { ArrowUpRight, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchPost } from "@/lib/api/scrolls";
import { readFreshSession } from "@/lib/auth/session";
import { memberName } from "@/lib/circles/preview";
import { postPosterURL } from "@/lib/media/urls";
import { strippedCaption } from "@/lib/music/markers";
import type { ScrollsPost } from "@/lib/types/scrolls";

export function CircleSharedPost({ postID, viewerID }: { postID: string; viewerID: string }) {
  const element = useRef<HTMLDivElement>(null);
  const [post, setPost] = useState<ScrollsPost | null | undefined>();

  useEffect(() => {
    const box = element.current;
    if (!box) return;
    const active = new AbortController();
    async function load() {
      try {
        const session = await readFreshSession();
        if (active.signal.aborted) return;
        if (session?.user.id !== viewerID) { setPost(null); return; }
        const loaded = await fetchPost(postID, session.token, active.signal);
        if (!active.signal.aborted) setPost(loaded);
      } catch {
        if (!active.signal.aborted) setPost(null);
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void load();
    }, { rootMargin: "140px" });
    observer.observe(box);
    return () => { observer.disconnect(); active.abort(); };
  }, [postID, viewerID]);

  const thumbnail = post ? postPosterURL(post) : null;
  const summary = post ? (strippedCaption(post.caption) || post.textBody || post.text_body || "View Scroll") : null;
  return (
    <div ref={element} className="min-w-[200px] max-w-xs">
      {post ? (
        <Link href={`/scroll/${encodeURIComponent(postID)}`} className="flex items-center gap-3 rounded-xl bg-black/25 p-2 hover:bg-black/40">
          {thumbnail ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={thumbnail} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          ) : <FileText size={20} aria-hidden className="m-2 shrink-0" />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-bold">{memberName(post.author ?? post.user)}</span>
            <span className="line-clamp-2 text-xs text-white/75">{summary}</span>
          </span>
          <ArrowUpRight size={16} aria-hidden className="shrink-0" />
        </Link>
      ) : <p className="rounded-xl bg-black/25 p-3 text-sm text-white/80">{post === null ? "Scroll unavailable" : "Shared a Scroll"}</p>}
    </div>
  );
}
