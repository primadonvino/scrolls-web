import { podcastLink, spotifyPin, type PodcastPinAudio, type PodcastPinReply } from "@/lib/post/podcastPin";

const publisherHosts = new Set([
  "feeds.megaphone.fm", "feeds.simplecast.com", "feeds.npr.org", "rss.art19.com",
  "rss.buzzsprout.com", "feeds.transistor.fm", "feed.podbean.com", "feeds.libsyn.com",
  "rss.acast.com", "feeds.acast.com", "feeds.captivate.fm", "feeds.omny.fm", "www.omnycontent.com"
]);

function decode(text: string) {
  return text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(amp|quot|apos|lt|gt|nbsp|#\d+|#x[0-9a-f]+);/gi, (encoded, entity: string) => {
      const named: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
      if (!entity.startsWith("#")) return named[entity.toLowerCase()] ?? encoded;
      const point = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return Number.isInteger(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : encoded;
    }).trim();
}

const normalize = (text: string) => text.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const tag = (xml: string, name: string) => decode(
  xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? ""
);

function attributes(text: string) {
  return Object.fromEntries([...text.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map((match) => [match[1].toLowerCase(), decode(match[2] ?? match[3])]));
}

async function readDocument(url: URL, maxBytes: number, revalidate: number) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(6500),
    headers: { "Accept-Language": "en-US" },
    next: { revalidate }
  });
  if (!response.ok || !response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let result = "";
  try {
    while (size < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      result += decoder.decode(value.subarray(0, maxBytes - size), { stream: true });
      size += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return result + decoder.decode();
}

type CatalogItem = {
  collectionName?: string;
  trackName?: string;
  feedUrl?: string;
  episodeUrl?: string;
  episodeContentType?: string;
  trackId?: number;
  kind?: string;
};

async function catalog(path: "/search" | "/lookup", query: Record<string, string>) {
  const url = new URL(path, "https://itunes.apple.com");
  url.search = new URLSearchParams(query).toString();
  const body = await readDocument(url, 1024 * 1024, 900);
  return body ? (JSON.parse(body) as { results?: CatalogItem[] }).results ?? [] : [];
}

async function resolveApple(url: URL) {
  const match = url.pathname.match(/\/id(\d{1,16})\/?$/);
  const id = url.searchParams.get("i");
  if (!match || (id && !/^\d{1,16}$/.test(id))) return undefined;
  const region = url.pathname.split("/")[1];
  const records = await catalog("/lookup", {
    id: match[1], entity: "podcastEpisode", country: /^[a-z]{2}$/.test(region) ? region : "us",
    limit: id ? "150" : "2"
  });
  const episode = records.find((item) => item.kind === "podcast-episode" && item.episodeContentType === "audio"
    && (!id || String(item.trackId) === id));
  const audio = podcastLink(episode?.episodeUrl ?? "");
  if (!audio || !episode?.trackName) return undefined;
  return { audioURL: audio.href, title: episode.trackName, subtitle: episode.collectionName };
}

async function publisherEpisode(episodeURL: URL, startTime?: number): Promise<PodcastPinAudio | undefined> {
  const html = await readDocument(episodeURL, 96 * 1024, 3600);
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => attributes(match[0]));
  const value = (name: string) => meta.find((element) => (element.property ?? element.name) === name)?.content;
  const title = value("og:title");
  const description = value("og:description");
  const day = value("music:release_date")?.slice(0, 10);
  if (!title || !description?.endsWith(" · Episode") || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const show = description.slice(0, -" · Episode".length);
  const listings = await catalog("/search", {
    term: show, country: "us", media: "podcast", entity: "podcast", limit: "10"
  });
  const feeds = [...new Set(listings.filter((entry) => normalize(entry.collectionName ?? "") === normalize(show))
    .map((entry) => entry.feedUrl).filter((feed): feed is string => Boolean(feed)))];
  if (feeds.length > 3) return undefined;
  let match: PodcastPinAudio | undefined;

  for (const candidate of feeds) {
    const feed = podcastLink(candidate);
    if (!feed || !publisherHosts.has(feed.hostname)) continue;
    const xml = await readDocument(feed, 3 * 1024 * 1024, 900).catch(() => "");
    const channel = xml.split(/<item(?:\s|>)/i, 1)[0];
    if (normalize(tag(channel, "title")) !== normalize(show)) continue;
    for (const item of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
      const episodeTitle = tag(item[1], "title");
      if (normalize(episodeTitle) !== normalize(title)) continue;
      const timestamp = Date.parse(tag(item[1], "pubDate"));
      if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== day) continue;
      const enclosure = item[1].match(/<enclosure\b[^>]*>/i);
      const media = attributes(enclosure?.[0] ?? "");
      const audio = podcastLink(media.url ?? "");
      if (!audio || !media.type?.toLowerCase().startsWith("audio/")) continue;
      if (match && match.audioURL !== audio.href) return undefined;
      const artwork = (item[1].match(/<itunes:image\b[^>]*>/i) ?? channel.match(/<itunes:image\b[^>]*>/i))?.[0];
      const artworkURL = podcastLink(attributes(artwork ?? "").href ?? "")?.href;
      match = { audioURL: audio.href, title: episodeTitle, subtitle: show, artworkURL, startTime };
    }
  }
  return match;
}

async function resolveSpotify(raw: string) {
  let pin = spotifyPin(raw);
  for (let i = 0; i < 4 && pin?.short; i += 1) {
    const response = await fetch(pin.source, { redirect: "manual", signal: AbortSignal.timeout(4000) });
    const location = response.headers.get("location");
    await response.body?.cancel();
    pin = location && response.status >= 300 && response.status < 400
      ? spotifyPin(new URL(location, pin.source).href) : null;
  }
  return pin && !pin.short ? pin : null;
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  const url = podcastLink(raw);
  if (!url) return Response.json({}, { status: 400 });

  const reply: PodcastPinReply = {};
  try {
    if (url.hostname === "podcasts.apple.com") {
      reply.audio = await resolveApple(url);
    } else {
      const pin = await resolveSpotify(raw);
      if (!pin) return Response.json({}, { status: 404 });
      reply.embedURL = pin.embed.href;
      if (pin.kind === "episode") {
        reply.audio = await publisherEpisode(pin.source, pin.startTime);
      }
    }
  } catch {
    // Keep any verified Spotify embed when publisher lookup fails.
  }
  return Response.json(reply, {
    status: reply.audio || reply.embedURL ? 200 : 404,
    headers: { "Cache-Control": reply.audio ? "public, max-age=300, s-maxage=900" : "public, max-age=60" }
  });
}
