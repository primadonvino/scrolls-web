"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { SiteHeader } from "@/components/SiteHeader";
import { UserBadges } from "@/components/UserBadges";
import { searchPosts, searchUsers } from "@/lib/api/scrolls";
import { readFreshSession } from "@/lib/auth/session";
import { parseArticle } from "@/lib/article/article";
import { postPosterURL } from "@/lib/media/urls";
import { parseMusicPost, strippedCaption } from "@/lib/music/markers";
import type { ScrollsPost, ScrollsUser } from "@/lib/types/scrolls";

import { IrisSearch, ResultFilters } from "@/components/IrisSearch";

const Games = dynamic(() => import("@/components/games/Games"), { ssr: false });

function authorName(post: ScrollsPost): string {
  const a = post.author ?? post.user;
  return a?.displayName ?? a?.display_name ?? a?.username ?? "Scrolls";
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [users, setUsers] = useState<ScrollsUser[]>([]);
  const [posts, setPosts] = useState<ScrollsPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  useEffect(() => {
    const trimmed = query.trim();
    setError(null);
    setUsers([]);
    setPosts([]);
    setSearched(false);
    setLoading(trimmed.length >= 2);
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const session = await readFreshSession();
        if (signal.aborted) return;
        const [people, content] = await Promise.allSettled([
          searchUsers(trimmed, session?.token, signal),
          searchPosts(trimmed, session?.token, signal),
        ]);
        if (signal.aborted) return;
        if (people.status === "fulfilled" && Array.isArray(people.value)) setUsers(people.value);
        if (content.status === "fulfilled") {
          const merged = [...content.value.relevant, ...content.value.recent];
          setPosts(Array.from(new Map(merged.map((post) => [post.id, post])).values()));
        }
        if (people.status === "rejected" || content.status === "rejected") {
          setError("Some Scrolls results couldn’t load. Please try again.");
        }
        setSearched(true);
      } catch {
        if (!signal.aborted) setError("Search failed. Please try again.");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Categorize posts the way iOS does: Articles, Music, Podcasts, then Scrolls.
  const { articles, music, podcasts, scrolls } = useMemo(() => {
    const articles: ScrollsPost[] = [];
    const music: ScrollsPost[] = [];
    const podcasts: ScrollsPost[] = [];
    const scrolls: ScrollsPost[] = [];
    for (const post of posts) {
      const m = parseMusicPost(post.caption);
      if (m.isPodcast) podcasts.push(post);
      else if (m.isMusic) music.push(post);
      else if (parseArticle(post)) articles.push(post);
      else scrolls.push(post);
    }
    return { articles, music, podcasts, scrolls };
  }, [posts]);

  const game = query.trim().toLowerCase();
  const playable = ["dice", "chess", "checkers", "runna"].includes(game);
  const empty = !playable && !error && searched && !users.length && !posts.length;

  const choices = [
    users.length ? "Creators" : "",
    articles.length ? "Articles" : "",
    music.length ? "Music" : "",
    podcasts.length ? "Podcasts" : "",
    scrolls.length ? "Scrolls" : "",
  ].filter(Boolean);
  const active = choices.includes(filter) ? filter : "All";
  const show = (name: string) => choices.includes(name) && (active === "All" || active === name);

  return (
    <div>
      <SiteHeader />
      <section className="mx-auto max-w-2xl px-5 pt-5 pb-28">
        <IrisSearch
          query={query}
          onChange={(value) => {
            setQuery(value);
            setFilter("All");
          }}
        />
        <ResultFilters choices={choices} active={active} select={setFilter} />
        {playable && <Games key={game} name={game} />}
        {error ? (
          <p className="mt-5 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-red-200">{error}</p>
        ) : null}
        {loading ? (
          <p role="status" className="mt-5 text-white/55">
            Searching…
          </p>
        ) : null}
        {empty ? (
          <p className="mt-5 text-white/50">No Scrolls results for &ldquo;{query.trim()}&rdquo;.</p>
        ) : null}

        <div className="mt-6 space-y-8">
          {show("Creators") ? (
            <Section title="Creators">
              <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
                {users.map((user) => (
                  <Link
                    key={user.id}
                    href={`/user/${encodeURIComponent(user.username)}`}
                    className="flex w-24 shrink-0 flex-col items-center gap-2 text-center"
                  >
                    <Avatar user={user} size={64} />
                    <div className="min-w-0 w-full">
                      <div className="flex items-center justify-center gap-1">
                        <span className="truncate text-xs font-bold text-white">
                          {user.displayName ?? user.display_name ?? user.username}
                        </span>
                        <UserBadges user={user} size={12} />
                      </div>
                      <p className="truncate text-[11px] text-white/45">@{user.username}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </Section>
          ) : null}

          {show("Articles") ? (
            <Section title="Articles">
              <div className="space-y-2">
                {articles.map((post) => (
                  <ListRow
                    key={post.id}
                    post={post}
                    label="Article"
                    title={parseArticle(post)?.headline ?? "Article"}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {show("Music") ? (
            <Section title="Music">
              <div className="space-y-2">
                {music.map((post) => (
                  <ListRow
                    key={post.id}
                    post={post}
                    label="Music"
                    title={parseMusicPost(post.caption).title ?? "Music release"}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {show("Podcasts") ? (
            <Section title="Podcasts">
              <div className="space-y-2">
                {podcasts.map((post) => (
                  <ListRow
                    key={post.id}
                    post={post}
                    label="Podcast"
                    title={parseMusicPost(post.caption).title ?? "Podcast"}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {show("Scrolls") ? (
            <Section title="Scrolls">
              <div className="grid grid-cols-2 gap-3">
                {scrolls.map((post) => (
                  <PostTile key={post.id} post={post} />
                ))}
              </div>
            </Section>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-black">{title}</h2>
      {children}
    </div>
  );
}

function Thumb({ src, className }: { src: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`${className} bg-gradient-to-br from-scrolls-panel2 to-black`} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" onError={() => setFailed(true)} className={`${className} object-cover`} />;
}

function ListRow({ post, label, title }: { post: ScrollsPost; label: string; title: string }) {
  return (
    <Link
      href={`/scroll/${post.id}`}
      className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 transition hover:bg-white/[0.07]"
    >
      <Thumb src={postPosterURL(post)} className="h-14 w-14 shrink-0 overflow-hidden rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-scrolls-gold">{label}</p>
        <p className="truncate font-bold text-white">{title}</p>
        <p className="truncate text-sm text-white/45">{authorName(post)}</p>
      </div>
    </Link>
  );
}

function PostTile({ post }: { post: ScrollsPost }) {
  const caption = strippedCaption(post.caption);
  const poster = postPosterURL(post);
  if (!poster) {
    const author = post.author ?? post.user;
    return (
      <Link
        href={`/scroll/${post.id}`}
        className="col-span-full flex items-start gap-3 rounded-2xl border border-white/10 bg-scrolls-panel p-4 transition hover:border-white/25"
      >
        {author && <Avatar user={author} size={36} />}
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{authorName(post)}</p>
          <p className="mt-1 line-clamp-4 whitespace-pre-line break-words text-[15px] text-white/80">
            {caption || "View scroll"}
          </p>
        </div>
      </Link>
    );
  }
  return (
    <Link
      href={`/scroll/${post.id}`}
      className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] transition hover:bg-white/[0.07]"
    >
      <Thumb src={poster} className="aspect-square w-full" />
      <div className="p-2.5">
        <p className="truncate text-xs font-bold text-white">{authorName(post)}</p>
        {caption ? <p className="line-clamp-2 text-xs text-white/50">{caption}</p> : null}
      </div>
    </Link>
  );
}
