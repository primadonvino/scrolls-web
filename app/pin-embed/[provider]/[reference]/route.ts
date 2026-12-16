import { pinVideoPlayerURL, validatePinEmbed, type PinEmbed } from '@/lib/post/pinEmbed';

function escapeHTML(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function xPostMarkup(reference: string) {
  const url = `https://x.com/i/status/${reference}`;
  const endpoint = new URL('https://publish.x.com/oembed');
  endpoint.search = new URLSearchParams({ url, omit_script: 'true', dnt: 'true' }).toString();
  let quote = '';
  try {
    const response = await fetch(endpoint, {
      redirect: 'error', signal: AbortSignal.timeout(3500), next: { revalidate: 3600 }
    });
    if (response.ok) {
      const data: { html?: string; author_name?: string } = await response.json();
      const paragraph = typeof data.html === 'string'
        ? data.html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1]
        : undefined;
      if (paragraph) {
        const text = paragraph.replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]*>/g, '').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        const author = typeof data.author_name === 'string' ? escapeHTML(data.author_name) : '';
        quote = `<p>${text}</p>${author ? `<span>${author}</span> · ` : ''}`;
      }
    }
  } catch {
    // The widget can still load if the text preview is temporarily unavailable.
  }
  return `<div id="x-widget"></div><blockquote id="x-quote">${quote}<a href="${url}" target="_blank" rel="noopener">View post on X</a></blockquote><script async src="https://platform.twitter.com/widgets.js" onload="twttr.widgets.createTweet('${reference}', document.getElementById('x-widget'), {align:'center', dnt:true}).then(widget=>{if(widget)document.getElementById('x-quote').hidden=true;}).catch(()=>{});"></script>`;
}

async function renderProvider({ provider, reference }: PinEmbed, parent: string) {
  if (provider === 'instagram') {
    const [kind, id] = reference.split('.');
    return {
      scriptOrigin: 'https://www.instagram.com', frameOrigins: 'https://www.instagram.com',
      body: `<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/${kind}/${id}/" data-instgrm-version="14"></blockquote><script async src="https://www.instagram.com/embed.js"></script>`
    };
  }
  if (provider === 'reddit') {
    const [community, id] = reference.split('.');
    const post = id ? `/r/${community}/comments/${id}/` : `/comments/${community}/`;
    return {
      scriptOrigin: 'https://embed.reddit.com', frameOrigins: 'https://embed.reddit.com',
      body: `<blockquote class="reddit-embed-bq"><a href="https://www.reddit.com${post}" target="_blank" rel="noopener">View post on Reddit</a></blockquote><script async src="https://embed.reddit.com/widgets.js" charset="UTF-8"></script>`
    };
  }
  if (provider === 'x') {
    return {
      scriptOrigin: 'https://platform.twitter.com', frameOrigins: 'https://platform.twitter.com https://syndication.twitter.com https://platform.x.com https://syndication.x.com',
      body: await xPostMarkup(reference)
    };
  }
  const frameURL = pinVideoPlayerURL({ provider, reference, height: 0 }, parent) ?? `https://player.vimeo.com/video/${reference}?dnt=1`;
  return {
    scriptOrigin: '', frameOrigins: new URL(frameURL).origin,
    body: `<iframe class="player ${provider}" title="Original video" src="${frameURL.replaceAll('&', '&amp;')}" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
  };
}

export async function GET(_request: Request, context: { params: Promise<{ provider: string; reference: string }> }) {
  const { provider, reference } = await context.params;
  const embed = validatePinEmbed(provider, reference);
  if (!embed) return new Response('Post unavailable', { status: 404 });
  const content = await renderProvider(embed, new URL(_request.url).hostname);
  const layout = embed.reference.startsWith('reel.') ? `${embed.provider} reel` : embed.provider;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Original post</title><style>
html,body{margin:0;padding:0;background:transparent}main{width:100%;display:flow-root}blockquote{margin:0}main>iframe{display:block;margin:0 auto!important;width:100%!important;max-width:100%!important;min-width:0!important;border:0}.player{height:auto;aspect-ratio:16/9}.player.tiktok,.reel>.player.facebook{aspect-ratio:9/16;max-height:720px}
main.twitch>iframe{min-width:400px!important;min-height:300px}main.kick>iframe{min-height:220px}
/* Instagram's resizing messages may be unavailable in an isolated frame. Reserve room for the actual player in that case. */
main.instagram>iframe{min-height:clamp(400px,calc(100vw + 145px),900px)!important;max-width:540px!important}main.reel>iframe{min-height:clamp(480px,calc(177.78vw + 95px),900px)!important}#x-widget:empty{display:none}#x-widget iframe{max-width:100%!important}main.x blockquote{box-sizing:border-box;min-height:100px;padding:16px;background:#fff;color:#0f1419;border:1px solid #d6dce1;border-radius:16px;font:15px system-ui;overflow-wrap:anywhere}main.x blockquote p{margin:0 0 12px;white-space:pre-wrap}main.x blockquote a{color:#1268a1}main.reddit blockquote{padding:16px;text-align:center;font:15px system-ui}main.reddit blockquote a{color:#ff6b42}
</style></head><body><main id="pin-post" class="${layout}">${content.body}</main><script>
const post=document.getElementById('pin-post');
const sendSize=()=>{const height=Math.ceil(post.getBoundingClientRect().height);if(height>=100 && window.parent!==window)window.parent.postMessage({type:'scrolls-pin-height',height},'*');};
new ResizeObserver(sendSize).observe(post);window.addEventListener('load',sendSize);
window.addEventListener('message',event=>{if(event.source===window.parent&&event.data?.type==='scrolls-pin-measure')sendSize();});
</script></body></html>`;
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    'Content-Security-Policy': `default-src 'none'; script-src 'unsafe-inline' ${content.scriptOrigin}; style-src 'unsafe-inline'; frame-src ${content.frameOrigins}; img-src ${content.frameOrigins} data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`,
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff'
  } });
}
