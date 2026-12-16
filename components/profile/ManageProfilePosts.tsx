"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteMusicPlaylist, deletePost, deleteRescroll } from "@/lib/api/scrolls";
import { readFreshSession } from "@/lib/auth/session";
import { parsePlaylistPost } from "@/lib/music/playlist";
import type { ScrollsPost } from "@/lib/types/scrolls";

function title(post: ScrollsPost) {
  if (post.caption?.startsWith("[VOICE] ")) return post.caption.split("\n").slice(1).join("\n").trim() || "Voice post";
  const text = post.quoteText ?? post.quote_text ?? post.textBody ?? post.text_body ?? post.caption;
  if (text?.trim() && !/^https?:\/\/[^\s]+$/.test(text.trim())) return text.trim();
  const origin = post.rescrollOrigin ?? post.rescroll_origin;
  if (origin) return origin.user?.username ? `Rescroll from @${origin.user.username}` : "Rescroll";
  if (post.websiteURL ?? post.website_url) return "Pin";
  return post.type === "photo" ? "Photo" : post.type === "video" ? "Video" : "Scroll";
}

export function ManageProfilePosts({ ownerID, posts, hasMore, onLoadMore, onDeleted, onClose }: {
  ownerID: string;
  posts: ScrollsPost[];
  hasMore: boolean;
  onLoadMore: () => Promise<void>;
  onDeleted: (ids: Set<string>) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const loadedIDs = new Set(posts.map((post) => post.id));
  const choices = posts.filter((post) => selected.has(post.id));
  const allLoaded = loadedIDs.size > 0 && choices.length === loadedIDs.size;

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => { node?.close(); };
  }, []);

  async function loadMore() {
    setLoading(true);
    setMessage("");
    try { await onLoadMore(); }
    catch { setMessage("Couldn’t load older posts. Try again."); }
    finally { setLoading(false); }
  }

  async function removeSelected() {
    setBusy(true);
    setMessage("");
    const completed = new Set<string>();
    try {
      const session = await readFreshSession();
      if (!session?.token || session.user.id.toLowerCase() !== ownerID.toLowerCase()) {
        setMessage("Sign back in to manage these posts.");
        return;
      }
      const originalIDs = new Set(choices.filter((post) => !(post.rescrollOrigin ?? post.rescroll_origin)).map((post) => post.id));
      const ordered = [...choices.filter((post) => originalIDs.has(post.id)), ...choices.filter((post) => !originalIDs.has(post.id))];
      for (const post of ordered) {
        const origin = post.rescrollOrigin ?? post.rescroll_origin;
        try {
          if (origin) {
            if (!completed.has(origin.postID)) await deleteRescroll(post.id, ownerID, session.token);
          } else {
            const playlist = parsePlaylistPost(post.caption);
            if (playlist) {
              try {
                await deleteMusicPlaylist(playlist.playlistID, ownerID, session.token);
              } catch (error) {
                if ((error as { status?: number }).status !== 404) throw error;
                await deletePost(post.id, ownerID, session.token);
              }
            } else {
              await deletePost(post.id, ownerID, session.token);
            }
          }
          completed.add(post.id);
        } catch {
          // Leave individual failures selected so the user can retry them.
        }
      }
      if (completed.size) {
        onDeleted(completed);
        setSelected((current) => new Set([...current].filter((id) => !completed.has(id))));
      }
      const remaining = choices.length - completed.size;
      setMessage(remaining ? `Couldn’t delete ${remaining} selected ${remaining === 1 ? "post" : "posts"}. Try again.` :
        `Deleted ${completed.size} ${completed.size === 1 ? "post" : "posts"}.`);
    } catch {
      setMessage("Couldn’t connect to Scrolls. Try again.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="manage-posts-heading"
    className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-white/15 bg-scrolls-panel p-5 text-white backdrop:bg-black/70"
    onCancel={(event) => { if (busy) event.preventDefault(); else onClose(); }}>
    <header className="mb-3 flex items-center justify-between gap-3">
      <h2 id="manage-posts-heading" className="text-lg font-bold">Manage posts</h2>
      <button type="button" onClick={onClose} disabled={busy} className="min-h-10 px-2 text-sm">Done</button>
    </header>
    {confirming ? (
      <div>
        <p className="my-4 text-sm">Permanently delete {choices.length} selected {choices.length === 1 ? "post" : "posts"}?</p>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="min-h-10 px-2 text-sm">Cancel</button>
          <button type="button" onClick={() => void removeSelected()} disabled={busy || !choices.length}
            className="min-h-10 rounded-full bg-red-600 px-4 text-sm font-semibold">
            {busy ? "Deleting…" : "Delete posts"}
          </button>
        </div>
      </div>
    ) : (
      <>
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="text-sm text-white/65">{choices.length} selected</span>
          <button type="button" disabled={!loadedIDs.size} onClick={() => setSelected(allLoaded ? new Set() : loadedIDs)}
            className="min-h-10 px-2 text-sm font-semibold disabled:opacity-40">
            {allLoaded ? "Deselect all" : hasMore ? "Select loaded" : "Select all"}
          </button>
        </div>
        <div className="max-h-[45vh] overflow-y-auto">
          {posts.map((post) => <label key={post.id} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-white/10 px-1 py-2 hover:bg-white/5">
            <input type="checkbox" checked={selected.has(post.id)} onChange={(event) => {
              const next = new Set(selected);
              if (event.currentTarget.checked) next.add(post.id); else next.delete(post.id);
              setSelected(next);
            }} />
            <span className="line-clamp-2 text-sm">{title(post)}</span>
          </label>)}
          {hasMore ? <button type="button" onClick={() => void loadMore()} disabled={loading}
            className="min-h-12 px-1 text-sm font-semibold">{loading ? "Loading…" : "Load older posts"}</button> : null}
          {!posts.length && !hasMore ? <p className="py-3 text-sm text-white/60">No posts to manage.</p> : null}
        </div>
        <button type="button" disabled={!choices.length} onClick={() => setConfirming(true)}
          className="mt-4 flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-red-600 text-sm font-semibold disabled:opacity-40">
          <Trash2 size={16} /> {choices.length ? `Delete (${choices.length})` : "Delete selected"}
        </button>
      </>
    )}
    {message ? <p role="status" className="mt-3 text-sm text-white/75">{message}</p> : null}
  </dialog>;
}
