"use client";

import { ArrowUpRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SEARCH_ENGINES, searchEngineByKey, searchEngineUrl } from "@/lib/iris/search-engines";
import { SITES, siteByKey, destinationUrl } from "@/lib/iris/sites";
import styles from "./IrisSearch.module.css";

const preference = "scrolls.iris.engine";

export function IrisSearch({ query, onChange }: { query: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [provider, setProvider] = useState("google");
  const term = query.trim();
  const site = siteByKey(provider);
  const engine = searchEngineByKey(provider) ?? SEARCH_ENGINES[0];
  const profile = /^@[\w.]{1,64}$/.test(term) && term !== "@." && term !== "@..";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(preference);
      if (saved && (searchEngineByKey(saved) || siteByKey(saved))) setProvider(saved);
    } catch {
      /* Storage is optional. */
    }
  }, []);

  function choose(key: string) {
    setProvider(key);
    try {
      localStorage.setItem(preference, key);
    } catch {
      /* Optional preference. */
    }
  }

  return (
    <header className={styles.panel}>
      <h1 className="sr-only">Search Scrolls</h1>
      <div role="search" className={styles.field}>
        <Search size={20} className="shrink-0 text-white/55" aria-hidden />
        <input
          ref={input}
          value={query}
          autoFocus
          aria-label="Search Scrolls"
          placeholder="Search Scrolls, users, or keywords"
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onChange("");
          }}
          className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-white/50"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            className="grid h-11 w-11 shrink-0 place-items-center text-white/60 hover:text-white"
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={styles.wordmark}>Iris</span>
        <a
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!term}
          href={term ? (site ? destinationUrl(site, term) : searchEngineUrl(engine, term)) : undefined}
          className={styles.action}
        >
          {site && profile ? "Open profile on" : "Search with"} {site?.name ?? engine.name}{" "}
          <ArrowUpRight size={16} aria-hidden />
        </a>
      </div>
      <div role="group" aria-label="Search engine" className={styles.chips}>
        {SEARCH_ENGINES.map((item) => (
          <button
            type="button"
            key={item.key}
            aria-pressed={provider === item.key}
            onClick={() => choose(item.key)}
          >
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
            {item.name}
          </button>
        ))}
      </div>
      <nav className={styles.shortcuts} aria-label="Site shortcuts">
        {SITES.map((item) => (
          <a
            key={item.key}
            href={destinationUrl(item, term)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={
              !term
                ? "Open " + item.name
                : profile
                  ? "Open " + term + " on " + item.name
                  : "Search " + item.name + " for " + term
            }
          >
            <span
              aria-hidden
              style={{ background: item.color, color: ["tiktok", "kick"].includes(item.key) ? "#111" : "#fff" }}
            >
              {item.key === "x" ? "𝕏" : item.name[0]}
            </span>
            {item.name}
          </a>
        ))}
      </nav>
      {!term && (
        <p className="mt-5 text-center text-sm text-white/60">
          Search Scrolls here, or use @handle to open a profile on another site.
        </p>
      )}
    </header>
  );
}

export function ResultFilters({
  choices,
  active,
  select,
}: {
  choices: string[];
  active: string;
  select: (name: string) => void;
}) {
  if (choices.length < 2) return null;
  return (
    <div className={styles.chips} role="group" aria-label="Filter Scrolls results">
      {["All", ...choices].map((name) => (
        <button key={name} type="button" aria-pressed={active === name} onClick={() => select(name)}>
          {name}
        </button>
      ))}
    </div>
  );
}
