import { findPinEmbed, pinShareProvider } from '@/lib/post/pinEmbed';

export async function GET(request: Request) {
  const original = new URL(request.url).searchParams.get('url') ?? '';
  const provider = original.length <= 4096 ? pinShareProvider(original) : null;
  if (!provider) return new Response(null, { status: 400 });

  const seen = new Set<string>();
  const signal = AbortSignal.timeout(7000);
  let current = new URL(original);
  try {
    for (let step = 0; step < 4 && !seen.has(current.href); step++) {
      seen.add(current.href);
      const response = await fetch(current, { redirect: 'manual', cache: 'no-store', signal });
      void response.body?.cancel().catch(() => {});
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get('location');
      if (!location || location.length > 4096) break;
      const next = new URL(location, current);
      if (next.protocol !== 'https:') break;
      const embed = findPinEmbed(next.href);
      if (embed?.provider === provider && (provider !== 'instagram' || embed.reference.startsWith('reel.'))) {
        return Response.json(embed, { headers: { 'Cache-Control': 'public, max-age=600' } });
      }
      if (pinShareProvider(next.href) !== provider) break;
      current = next;
    }
  } catch {
    // The original link is still available when a provider will not resolve it.
  }
  return new Response(null, { status: 404 });
}
