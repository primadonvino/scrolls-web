export type PinEmbed = { provider: string; reference: string; height: number; portrait?: boolean };

const instagramHosts = ['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am'];
const tiktokHosts = ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'];
const facebookHosts = ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'];
const redditHosts = ['reddit.com', 'www.reddit.com', 'old.reddit.com', 'new.reddit.com', 'm.reddit.com', 'np.reddit.com'];
const twitchHosts = ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv', 'player.twitch.tv'];
const kickHosts = ['kick.com', 'www.kick.com', 'm.kick.com', 'player.kick.com'];
const nonChannels = new Set('about account browse categories category clip clips creator dashboard directory downloads drops embed following friends help home inventory jobs login messages moderator p popout prime privacy search settings signup store subscriptions team terms turbo video videos wallet'.split(' '));

export function findPinEmbed(raw: string): PinEmbed | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/\.$/, '').toLowerCase();
  const path = url.pathname.split('/').filter(Boolean);
  let provider: string | undefined;
  let reference: string | undefined;
  if (twitchHosts.includes(host) || kickHosts.includes(host)) {
    provider = twitchHosts.includes(host) ? 'twitch' : 'kick';
    if (host === 'player.twitch.tv') {
      if (!path.length) reference = url.searchParams.get('channel') ?? undefined;
    } else if (path.length === 1 && !Array.from(url.searchParams.keys()).some(key => ['clip', 'clip_id', 'video'].includes(key.toLowerCase()))) {
      reference = path[0];
    }
    reference = reference?.toLowerCase();
  } else if (instagramHosts.includes(host)
      && path.length === 2 && ['p', 'reel', 'reels', 'tv'].includes(path[0])) {
    [provider, reference] = ['instagram', `${path[0] === 'reels' ? 'reel' : path[0]}.${path[1]}`];
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    provider = 'youtube';
    reference = host === 'youtu.be' && path.length === 1 ? path[0]
      : path.length === 1 && path[0] === 'watch' ? url.searchParams.get('v') ?? undefined
      : path.length === 2 && ['shorts', 'live', 'embed'].includes(path[0]) ? path[1] : undefined;
  } else if (tiktokHosts.includes(host)
      && path.length === 3 && path[0].startsWith('@') && path[1] === 'video') {
    [provider, reference] = ['tiktok', path[2]];
  } else if (facebookHosts.includes(host) && host !== 'fb.watch') {
    provider = 'facebook';
    if (path.length === 2 && ['reel', 'reels'].includes(path[0])) {
      reference = `reel.${path[1]}`;
    } else if (path.length === 1 && ['watch', 'video.php'].includes(path[0])) {
      reference = `video.${url.searchParams.get('v') ?? ''}`;
    } else {
      const videos = path.indexOf('videos');
      if (videos >= 0 && [2, 3].includes(path.length - videos)) {
        reference = `video.${path[path.length - 1]}`;
      }
    }
  } else if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    provider = 'vimeo';
    reference = path.length === 1 ? path[0] : path.length === 2 && path[0] === 'video' ? path[1] : undefined;
  } else if (redditHosts.includes(host)) {
    provider = 'reddit';
    if (path.length >= 4 && path.length <= 5 && path[0] === 'r' && path[2] === 'comments') {
      reference = `${path[1]}.${path[3]}`;
    } else if (path.length === 2 && path[0] === 'comments') {
      reference = path[1];
    }
  } else if (['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'].includes(host)) {
    provider = 'x';
    if (path.length >= 3 && path[1] === 'status') reference = path[2];
    else if (path.length >= 4 && path[0] === 'i' && path[1] === 'web' && path[2] === 'status') reference = path[3];
  }
  const embed = provider && reference ? validatePinEmbed(provider, reference) : null;
  return embed?.provider === 'youtube' && path[0] === 'shorts' ? { ...embed, portrait: true } : embed;
}

export function validatePinEmbed(provider: string, reference: string): PinEmbed | null {
  switch (provider) {
    case 'twitch':
    case 'kick': {
      const format = provider === 'twitch' ? /^[a-z0-9_]{1,25}$/ : /^[a-z0-9_-]{1,64}$/;
      return format.test(reference) && !nonChannels.has(reference)
        ? { provider, reference, height: provider === 'twitch' ? 300 : 220 } : null;
    }
    case 'instagram':
      return /^(p|reel|tv)\.[A-Za-z0-9_-]{1,32}$/.test(reference)
        ? { provider, reference, height: reference.startsWith('reel.') ? 640 : 500 } : null;
    case 'youtube':
      return /^[A-Za-z0-9_-]{11}$/.test(reference) ? { provider, reference, height: 240 } : null;
    case 'tiktok':
      return /^\d{10,24}$/.test(reference) ? { provider, reference, height: 560 } : null;
    case 'facebook':
      return /^(reel|video)\.[0-9]{1,24}$/.test(reference)
        ? { provider, reference, height: 560, portrait: reference.startsWith('reel.') } : null;
    case 'vimeo':
      return /^\d{1,16}$/.test(reference) ? { provider, reference, height: 240 } : null;
    case 'reddit':
      return /^(?:[A-Za-z0-9_]{2,32}\.)?[a-z0-9]{3,12}$/.test(reference) ? { provider, reference, height: 400 } : null;
    case 'x':
      return /^\d{1,24}$/.test(reference) ? { provider, reference, height: 500 } : null;
    default: return null;
  }
}

export function pinEmbedPath(embed: PinEmbed) {
  return `/pin-embed/${embed.provider}/${embed.reference}`;
}

export function pinShareProvider(raw: string): 'tiktok' | 'instagram' | 'facebook' | 'reddit' | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  const path = url.pathname.split('/').filter(Boolean);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(path[path.length - 1] ?? '')) return null;
  if (tiktokHosts.includes(host) && ((['vm.tiktok.com', 'vt.tiktok.com'].includes(host) && path.length === 1)
    || (path.length === 2 && path[0] === 't'))) return 'tiktok';
  if (instagramHosts.includes(host) && path.length === 3 && path[0] === 'share' && path[1] === 'reel') return 'instagram';
  if (facebookHosts.includes(host) && ((host === 'fb.watch' && path.length === 1)
    || (path.length === 3 && path[0] === 'share' && ['r', 'v'].includes(path[1])))) return 'facebook';
  if ((host === 'redd.it' && path.length === 1) || (redditHosts.includes(host)
    && path.length === 4 && ['r', 'user', 'u'].includes(path[0]) && path[2] === 's')) return 'reddit';
  return null;
}

export function pinVideoPlayerURL(embed: PinEmbed, parent = 'scrolls.adastra.love'): string | null {
  switch (embed.provider) {
    case 'twitch':
      return `https://player.twitch.tv/?${new URLSearchParams({channel: embed.reference, parent, autoplay: 'false', playsinline: 'true'})}`;
    case 'kick':
      return `https://player.kick.com/${embed.reference}?autoplay=false&allowfullscreen=true`;
    case 'youtube':
      return `https://www.youtube-nocookie.com/embed/${embed.reference}?playsinline=1`;
    case 'tiktok':
      return `https://www.tiktok.com/player/v1/${embed.reference}`;
    case 'facebook': {
      const [kind, id] = embed.reference.split('.');
      const href = kind === 'reel' ? `https://www.facebook.com/reel/${id}/` : `https://www.facebook.com/watch/?v=${id}`;
      const query = new URLSearchParams({ href, show_text: 'false' });
      return `https://www.facebook.com/plugins/video.php?${query}`;
    }
    default:
      return null;
  }
}
