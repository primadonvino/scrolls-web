"use client";

import Link from "next/link";
import { Eye } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { FeaturedAudioSnippet } from "@/components/post/FeaturedAudioSnippet";
import { MediaRenderer } from "@/components/media/MediaRenderer";
import { AnglesPostPlayer } from "@/components/post/AnglesPostPlayer";
import { PinPostFrame } from "@/components/post/PinPostFrame";
import { isPodcastPin, PodcastPinPlayer } from "@/components/post/PodcastPinPlayer";
import { ArticleCard } from "@/components/post/ArticleCard";
import { VoicePlayer } from "@/components/post/VoicePlayer";
import { MusicCard } from "@/components/post/MusicCard";
import { PhotoCarousel } from "@/components/post/PhotoCarousel";
import { PostActions } from "@/components/post/PostActions";
import { UserBadges } from "@/components/UserBadges";
import { anglesPostID } from "@/lib/post/angles";
import { parseLinkPin } from "@/lib/post/linkPin";
import { usePostViews } from "@/lib/post/views";
import { isArticlePost } from "@/lib/article/article";
import { postMediaURL } from "@/lib/media/urls";
import { PlaylistCard } from "@/components/post/PlaylistCard";
import { featuredDisplayArtist, featuredDisplayTitle, parseFeaturedMusic } from "@/lib/music/featured";
import { isMusicOrPodcast, photoCarouselURLs, strippedCaption } from "@/lib/music/markers";
import { parsePlaylistPost } from "@/lib/music/playlist";
import { parseVideoCategory, videoCategoryLabel } from "@/lib/video/category";
import type { ScrollsPost } from "@/lib/types/scrolls";

export function PostCard({
  post,
  onBlocked,
  onDeleted
}: {
  post: ScrollsPost;
  onBlocked?: (userID: string) => void;
  onDeleted?: (postID: string) => void;
}) {
  // For a rescroll, post.author is the rescroller; the real author of the
  // content is rescrollOrigin.user (matches iOS `rescrollOrigin?.user ?? user`).
  const rescroll = post.rescrollOrigin ?? post.rescroll_origin ?? null;
  const rescroller = rescroll ? post.author ?? post.user : null;
  const quoteText = (post.quoteText ?? post.quote_text ?? "").trim();
  const author = rescroll?.user ?? post.author ?? post.user;
  const displayName = author?.displayName ?? author?.display_name ?? author?.username ?? "Scrolls user";
  const username = author?.username ?? "user";
  const [caption, setCaption] = useState(post.caption ?? "");
  const isMusic = isMusicOrPodcast(post);
  const isArticle = !isMusic && isArticlePost(post);
  const anglesID = anglesPostID(post);
  const pin = !isMusic && !isArticle ? parseLinkPin(post) : null;
  const voice = caption.match(/^\[VOICE\] [1-9]\d{0,4} [0-9a-f]{48}(?=\r?\n|$)/)?.[0];
  const isVideo = !voice && !isMusic && !isArticle && (anglesID !== null || (post.mediaPreview?.type ?? post.type) === "video");
  const videoLabel = isVideo ? videoCategoryLabel(parseVideoCategory(post.caption)) : null;
  const playlistMeta = parsePlaylistPost(post.caption);
  const featured = !isMusic && !isArticle && !playlistMeta ? parseFeaturedMusic(post.caption) : null;
  const isPhoto = (post.mediaPreview?.type ?? post.type) === "photo";
  const displayCaption = playlistMeta ? null : strippedCaption(caption);
  const articleRef = useRef<HTMLElement>(null);
  const views = usePostViews(rescroll?.postID ?? post.id, author?.id, articleRef);
  const carouselExtras = !isMusic && !isArticle ? photoCarouselURLs(post.caption) : [];
  const carouselImages = carouselExtras.length
    ? ([postMediaURL(post), ...carouselExtras].filter(Boolean) as string[])
    : [];
  const isCarousel = carouselImages.length > 1;

  return (
    <article ref={articleRef} className="scrolls-glass relative rounded-[1.8rem] p-4 has-[details[open]]:z-30">
      {rescroller ? (
        <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-white/45">
          <span aria-hidden>↻</span>
          <span>Rescrolled by</span>
          <Link href={`/user/${encodeURIComponent(rescroller.username ?? "user")}`} className="hover:underline">
            @{rescroller.username ?? "user"}
          </Link>
        </div>
      ) : null}
      {quoteText ? (
        <div className="mb-4 rounded-2xl border border-scrolls-blue/25 bg-white/[0.03] p-4">
          {rescroller?.username ? (
            <p className="mb-1 text-sm font-bold text-white/55">@{rescroller.username}</p>
          ) : null}
          <p className="whitespace-pre-wrap text-[15px] font-semibold leading-relaxed text-white/90">{quoteText}</p>
        </div>
      ) : null}
      {/* Quote rescrolls render the original as a distinct embedded card (X-style). */}
      <div className={quoteText ? "rounded-2xl border border-white/12 bg-white/[0.02] p-3" : "contents"}>
      <Link href={`/user/${encodeURIComponent(username)}`} className="mb-4 flex items-center gap-3">
        <Avatar user={author} size={44} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-bold">{displayName}</span>
            <UserBadges user={author} size={15} />
          </div>
          <div className="truncate text-sm text-white/55">@{username}</div>
        </div>
        {views !== null ? (
          <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-white/55"
            aria-label={`${views.toLocaleString()} views`} title={`${views.toLocaleString()} views`}>
            <Eye size={15} aria-hidden />
            {new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(views)}
          </span>
        ) : null}
      </Link>
      {featured ? (
        <Link
          href={`/scroll/${encodeURIComponent(featured.postID)}`}
          className="-mt-2 mb-3 inline-flex max-w-full items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs transition hover:bg-white/10"
        >
          <span className="text-scrolls-gold">♪</span>
          <span className="min-w-0 truncate text-white/85">
            <span className="font-bold">{featuredDisplayTitle(featured)}</span>
            <span className="text-white/45"> · {featuredDisplayArtist(featured)}</span>
          </span>
        </Link>
      ) : null}
      {featured && isPhoto ? <FeaturedAudioSnippet targetRef={articleRef} link={featured} /> : null}
      {voice && postMediaURL(post) ? <VoicePlayer id={post.id} url={postMediaURL(post)!} header={voice} author={displayName}/> : playlistMeta ? (
        <PlaylistCard post={post} meta={playlistMeta} />
      ) : isMusic ? (
        <MusicCard post={post} />
      ) : isArticle ? (
        <ArticleCard post={post} />
      ) : anglesID ? (
        <AnglesPostPlayer key={anglesID} postID={anglesID} />
      ) : pin ? (
        <div className="space-y-2.5">
          <a
            href={pin.url}
            aria-label={`Open Pin on ${pin.source}`}
            className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 text-xs font-semibold text-white/85 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scrolls-blue"
          >
            <span className="text-scrolls-blue">Pin</span>
            <span aria-hidden className="text-white/35">·</span>
            <span className="truncate">{pin.source}</span>
            <span aria-hidden className="text-white/55">↗</span>
          </a>
          {pin.text ? <p className="whitespace-pre-wrap break-words text-sm text-white/85">{pin.text}</p> : null}
          {isPodcastPin(pin.url)
            ? <PodcastPinPlayer key={pin.url} url={pin.url} postID={post.id} title={pin.text} />
            : <PinPostFrame url={pin.url} source={pin.source} />}
        </div>
      ) : isCarousel ? (
        <PhotoCarousel images={carouselImages} alt={displayCaption ?? undefined} />
      ) : (
        <Link href={`/scroll/${post.id}`} className="block">
          <MediaRenderer post={post} />
        </Link>
      )}
      {videoLabel ? (
        <span className="mt-3 inline-block rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-bold uppercase tracking-wide text-scrolls-gold">
          {videoLabel}
        </span>
      ) : null}
      {!pin && !isMusic && !isArticle && displayCaption ? (
        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-white/85">{displayCaption}</p>
      ) : null}
      </div>
      <PostActions
        post={post}
        onBlocked={onBlocked}
        onDeleted={onDeleted}
        onCaptionUpdated={(_, next) => setCaption(next)}
      />
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-white/45">
        <span>{post.locationCity ?? post.location_city ?? ""}</span>
        <Link href={`/scroll/${post.id}`} className="font-semibold text-white/75">Open scroll</Link>
      </div>
    </article>
  );
}
