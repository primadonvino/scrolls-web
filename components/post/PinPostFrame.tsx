"use client";

import { useEffect, useRef, useState } from 'react';
import { FileText, Play } from 'lucide-react';
import { findPinEmbed, pinEmbedPath, pinShareProvider, pinVideoPlayerURL, type PinEmbed } from '@/lib/post/pinEmbed';

export function PinPostFrame({ url, source }: { url: string; source: string }) {
  const embed = findPinEmbed(url);
  if (embed) return <PinEmbedFrame key={url} embed={embed} source={source} />;
  return pinShareProvider(url) ? <SharedPinFrame key={url} url={url} source={source} /> : null;
}

function SharedPinFrame({ url, source }: { url: string; source: string }) {
  const [embed, setEmbed] = useState<PinEmbed>();
  const [attempt, setAttempt] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (attempt === 0) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ url });
    async function resolve() {
      try {
        const response = await fetch(`/api/pin-embed?${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Video unavailable');
        const result: PinEmbed = await response.json();
        if (!controller.signal.aborted) setEmbed(result);
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      }
    }
    void resolve();
    return () => controller.abort();
  }, [attempt, url]);

  if (embed) return <PinEmbedFrame embed={embed} source={source} />;
  const loading = attempt > 0 && !unavailable;
  const content = source === "Reddit" ? "post" : "video";
  return <div className="grid min-h-28 place-items-center gap-2 rounded-2xl bg-black/25 p-3 text-center">
    {unavailable ? <p role="status" className="text-sm text-white/75">{`This ${content} couldn’t load here.`}</p> : null}
    <button type="button" disabled={loading} onClick={() => { setUnavailable(false); setAttempt(attempt + 1); }}
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold hover:bg-white/15 disabled:opacity-60">
      {source === "Reddit" ? <FileText size={16} aria-hidden /> : <Play size={16} aria-hidden />}
      {loading ? `Loading ${content}…` : unavailable ? `Retry ${content}` : `Load ${source} ${content}`}
    </button>
  </div>;
}

function LiveChannel({ embed, source }: { embed: PinEmbed; source: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const visibility = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    visibility.observe(node);
    // Keep Twitch's 400 × 300 viewport intact and fit its controls within narrow cards.
    const size = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (width > 0) setScale(Math.min(1, width / 400));
    });
    if (embed.provider === 'twitch') size.observe(node);
    return () => { visibility.disconnect(); size.disconnect(); };
  }, [embed.provider]);
  const src = visible && pinVideoPlayerURL(embed, window.location.hostname);
  return <div ref={container} className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black"
    style={{ minHeight: embed.height * scale }}>
    {src && <iframe title={`${source} stream · ${embed.reference}`} src={src} loading="lazy"
      allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
      className="absolute inset-0 block origin-top-left"
      style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }} />}
  </div>;
}

function PinEmbedFrame({ embed, source }: { embed: PinEmbed; source: string }) {
  if (embed.provider === 'twitch' || embed.provider === 'kick') return <LiveChannel embed={embed} source={source} />;
  if (embed.provider === 'instagram') {
    return <InstagramFrame key={embed.reference} reference={embed.reference} />;
  }
  const src = pinVideoPlayerURL(embed);
  if (src) {
    const portrait = embed.portrait || embed.provider === 'tiktok';
    return <iframe
      src={src}
      title={`${source} video player`}
      loading="lazy"
      allow="fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className={`mx-auto block w-full rounded-2xl bg-black/35 ${portrait ? 'aspect-[9/16] max-w-[380px]' : 'aspect-video min-h-[200px]'}`}
    />;
  }
  const path = pinEmbedPath(embed);
  return <ProviderFrame key={path} path={path} initialHeight={embed.provider === 'vimeo' ? '56.25cqw' : embed.height} source={source} />;
}

const instagramOrigin = 'https://www.instagram.com';

function InstagramFrame({ reference }: { reference: string }) {
  const [kind, id] = reference.split('.');
  const isReel = kind === 'reel';
  const maxWidth = isReel ? 380 : 520;
  const initialHeight = isReel ? 'clamp(480px, calc(177.78cqw + 95px), 900px)'
    : 'clamp(370px, calc(100cqw + 145px), 900px)';
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const src = `${instagramOrigin}/${kind}/${id}/embed/?cr=1&v=14&wp=${maxWidth}`;

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== instagramOrigin || event.source !== frame.current?.contentWindow) return;
      let data = event.data;
      if (typeof data === 'string') {
        if (data.length > 4096) return;
        try { data = JSON.parse(data); } catch { return; }
      }
      const height = data?.details?.height;
      if (data?.type !== 'MEASURE' || typeof height !== 'number' || !Number.isFinite(height)) return;
      setHeight(Math.max(200, Math.min(1020, Math.ceil(height) + 1)));
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Instagram needs its own origin for its media and styles in WebKit.
  // This frame is on Instagram, so it cannot access the Scrolls page.
  return <div className="mx-auto w-full" style={{ maxWidth, containerType: 'inline-size' }}>
    <iframe
      ref={frame}
      src={src}
      title="Original post on Instagram"
      loading="lazy"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      allow="fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="block w-full rounded-2xl bg-white/[0.04]"
      style={{ height: height ?? initialHeight }}
    />
  </div>;
}

function ProviderFrame({ path, initialHeight, source }: { path: string; initialHeight: number | string; source: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(initialHeight);
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== 'null') return;
      const value = event.data;
      if (value?.type !== 'scrolls-pin-height' || typeof value.height !== 'number' || !Number.isFinite(value.height)) return;
      setHeight(Math.max(100, Math.min(900, Math.ceil(value.height))));
    }
    window.addEventListener('message', onMessage);
    frame.current?.contentWindow?.postMessage({ type: 'scrolls-pin-measure' }, '*');
    return () => window.removeEventListener('message', onMessage);
  }, []);
  return <div style={{ containerType: 'inline-size' }}>
    <iframe
      ref={frame}
      src={path}
      title={`Original post on ${source}`}
      loading="lazy"
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      allow="fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      onLoad={() => frame.current?.contentWindow?.postMessage({ type: 'scrolls-pin-measure' }, '*')}
      className="block w-full rounded-2xl bg-white/[0.04]"
      style={{ height }}
    />
  </div>;
}
