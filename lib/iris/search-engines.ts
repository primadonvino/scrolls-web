// Synced from Iris src/lib/search-engines.ts.
export interface SearchEngine {
  key: string;
  name: string;
  home: string;
  color: string;
  queryParameter: "q" | "p" | "text";
  searchBase: string;
}

export const SEARCH_ENGINE_COOKIE = "iris_search_engine";

export const SEARCH_ENGINES: SearchEngine[] = [
  { key: "google", name: "Google", home: "https://www.google.com", color: "#4285F4", queryParameter: "q", searchBase: "https://www.google.com/search" },
  { key: "bing", name: "Bing", home: "https://www.bing.com", color: "#008373", queryParameter: "q", searchBase: "https://www.bing.com/search" },
  { key: "yahoo", name: "Yahoo!", home: "https://search.yahoo.com", color: "#6001D2", queryParameter: "p", searchBase: "https://search.yahoo.com/search" },
  { key: "yandex", name: "Yandex", home: "https://yandex.com", color: "#FC3F1D", queryParameter: "text", searchBase: "https://yandex.com/search/" },
  { key: "duckduckgo", name: "DuckDuckGo", home: "https://duckduckgo.com", color: "#DE5833", queryParameter: "q", searchBase: "https://duckduckgo.com/" }
];

export function searchEngineByKey(key: string | null | undefined): SearchEngine | undefined {
  return SEARCH_ENGINES.find((engine) => engine.key === key);
}

export function searchEngineUrl(engine: SearchEngine, query: string): string {
  const q = query.trim();
  if (!q) return engine.home;
  const url = new URL(engine.searchBase);
  url.searchParams.set(engine.queryParameter, q);
  return url.toString();
}
