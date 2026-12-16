// Synced from Iris src/lib/sites.ts.
/**
 * Sites Iris searches. Client-safe. Searching opens the site's own results
 * page in a new browser tab — these sites cannot be embedded in another page.
 */
export interface Site {
  key: string;
  name: string;
  home: string;
  /** Brand color for the chip dot. */
  color: string;
  search: (q: string) => string;
  /** Profile URL for "@handle" queries. */
  profile: (handle: string) => string;
}

const e = encodeURIComponent;

/** Cookie holding the last-picked site on the start page. */
export const SITE_COOKIE = "iris_site";

export const SITES: Site[] = [
  {
    key: "x",
    name: "X",
    home: "https://x.com",
    color: "#111111",
    search: (q) => `https://x.com/search?q=${e(q)}&src=typed_query`,
    profile: (h) => `https://x.com/${e(h)}`
  },
  {
    key: "youtube",
    name: "YouTube",
    home: "https://www.youtube.com",
    color: "#FF0033",
    search: (q) => `https://www.youtube.com/results?search_query=${e(q)}`,
    profile: (h) => `https://www.youtube.com/@${e(h)}`
  },
  {
    key: "tiktok",
    name: "TikTok",
    home: "https://www.tiktok.com",
    color: "#25F4EE",
    search: (q) => `https://www.tiktok.com/search?q=${e(q)}`,
    profile: (h) => `https://www.tiktok.com/@${e(h)}`
  },
  {
    key: "instagram",
    name: "Instagram",
    home: "https://www.instagram.com",
    color: "#E1306C",
    search: (q) => `https://www.instagram.com/explore/search/keyword/?q=${e(q)}`,
    profile: (h) => `https://www.instagram.com/${e(h)}/`
  },
  {
    key: "twitch",
    name: "Twitch",
    home: "https://www.twitch.tv",
    color: "#9146FF",
    search: (q) => `https://www.twitch.tv/search?term=${e(q)}`,
    profile: (h) => `https://www.twitch.tv/${e(h)}`
  },
  {
    key: "kick",
    name: "Kick",
    home: "https://kick.com",
    color: "#53FC18",
    search: (q) => `https://kick.com/search?query=${e(q)}`,
    profile: (h) => `https://kick.com/${e(h)}`
  },
  {
    key: "reddit",
    name: "Reddit",
    home: "https://www.reddit.com",
    color: "#FF4500",
    search: (q) => `https://www.reddit.com/search/?q=${e(q)}`,
    profile: (h) => `https://www.reddit.com/user/${e(h)}/`
  }
];

export const SITE_KEYS = SITES.map((s) => s.key);

export function siteByKey(key: string | null | undefined): Site | undefined {
  return SITES.find((s) => s.key === key);
}

/** "@name" jumps to a profile; anything else is a search. Empty opens the home page. */
export function destinationUrl(site: Site, query: string): string {
  const q = query.trim();
  if (!q) return site.home;
  const handle = /^@([\w.]{1,64})$/.exec(q)?.[1];
  return handle && handle !== "." && handle !== ".." ? site.profile(handle) : site.search(q);
}
