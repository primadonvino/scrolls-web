import { anglesPostID } from "@/lib/post/angles";
import { isArticlePost } from "@/lib/article/article";
import { isPlaylistPost } from "@/lib/music/playlist";
import type { ScrollsPost } from "@/lib/types/scrolls";

const SOURCES: Array<[string, string[]]> = [
  ["Instagram", ["instagram.com", "instagr.am"]],
  ["TikTok", ["tiktok.com"]],
  ["YouTube", ["youtube.com", "youtu.be"]],
  ["X", ["x.com", "twitter.com", "t.co"]],
  ["Facebook", ["facebook.com", "fb.watch", "fb.me"]],
  ["Threads", ["threads.com", "threads.net"]],
  ["Reddit", ["reddit.com", "redd.it"]],
  ["Pinterest", ["pinterest.com", "pin.it"]],
  ["Snapchat", ["snapchat.com"]],
  ["Bluesky", ["bsky.app"]],
  ["LinkedIn", ["linkedin.com", "lnkd.in"]],
  ["Twitch", ["twitch.tv"]],
  ["Kick", ["kick.com"]],
  ["Vimeo", ["vimeo.com"]],
  ["Tumblr", ["tumblr.com"]],
  ["Spotify", ["spotify.com", "spotify.link"]],
  ["Apple Music", ["music.apple.com"]],
  ["SoundCloud", ["soundcloud.com"]]
];

export function parsePinURL(input?: string | null) {
  const raw = input?.trim();
  if (!raw || !/^https?:\/\//i.test(raw) || new TextEncoder().encode(raw).length > 4096) return null;
  try {
    const url = new URL(raw);
    if (!url.hostname || url.username || url.password) return null;
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    const source = SOURCES.find(([, domains]) =>
      domains.some((domain) => host === domain || host.endsWith(`.${domain}`))
    )?.[0] ?? host.replace(/^www\./, "");
    return { url: url.href, host, source };
  } catch {
    return null;
  }
}

export function parseLinkPin(post: ScrollsPost) {
  if (anglesPostID(post) || (post.mediaPreview?.type ?? post.type) !== "text" || isArticlePost(post) || isPlaylistPost(post.caption)) return null;
  const origin = post.rescrollOrigin ?? post.rescroll_origin;
  const pin = parsePinURL(origin?.websiteURL ?? post.websiteURL ?? post.website_url);
  if (!pin) return null;
  const text = (post.textBody ?? post.text_body ?? post.mediaPreview?.text?.cachedText ?? "").trim();
  return { ...pin, text: parsePinURL(text)?.url === pin.url ? "" : text };
}
