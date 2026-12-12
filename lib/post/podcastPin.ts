const spotifyShortHosts = new Set(["spotify.link", "spoti.fi"]);
const spotifyKinds = new Set(["episode", "show", "track", "album", "playlist", "artist"]);

export function podcastLink(raw: string) {
  if (raw.length > 4096) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url : null;
  } catch {
    return null;
  }
}

export function spotifyPin(raw: string) {
  const url = podcastLink(raw);
  if (!url) return null;
  const path = url.pathname.split("/").filter(Boolean);
  if (spotifyShortHosts.has(url.hostname)) {
    return path.length === 1 && /^[A-Za-z0-9_-]{1,80}$/.test(path[0])
      ? { source: url, short: true as const }
      : null;
  }
  if (url.hostname !== "open.spotify.com") return null;
  if (/^intl-[a-z]{2}$/.test(path[0] ?? "")) path.shift();
  if (path[0] === "embed") path.shift();
  const [kind, id] = path;
  if (path.length !== 2 || !spotifyKinds.has(kind) || !/^[A-Za-z0-9]{22}$/.test(id)) return null;
  const source = new URL(`https://open.spotify.com/${kind}/${id}`);
  const embed = new URL(`https://open.spotify.com/embed/${kind}/${id}`);
  const timestamp = url.searchParams.get("t");
  const startTime = timestamp && /^\d{1,5}$/.test(timestamp) && Number(timestamp) <= 86400
    ? Number(timestamp) : undefined;
  if (kind === "episode" && startTime) {
    source.searchParams.set("t", String(startTime));
    embed.searchParams.set("t", String(startTime));
  }
  return { source, embed, kind, startTime, short: false as const };
}

export function directPodcastAudio(raw: string) {
  const url = podcastLink(raw);
  return url && /\.(mp3|m4a|aac|flac|wav|ogg|opus)$/i.test(url.pathname) ? url.href : null;
}

export type PodcastPinAudio = {
  audioURL: string;
  title: string;
  subtitle?: string;
  artworkURL?: string;
  startTime?: number;
};

export type PodcastPinReply = { audio?: PodcastPinAudio; embedURL?: string };
