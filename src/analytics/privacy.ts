import { pageMetadata } from '../data/pageMetadata';
import { SITE_NAME, SITE_URL } from '../data/site';

export const campaignValues = {
  utm_source: ['instagram', 'facebook', 'telegram', 'viber', 'google', 'bing', 'newsletter', 'pinterest', 'behance', 'qr', 'partner'],
  utm_medium: ['social', 'organic', 'referral', 'email', 'qr', 'cpc'],
  utm_campaign: ['portfolio', 'portrait-kyiv', 'fashion-kyiv', 'personal-kyiv', 'commercial-kyiv', 'spring-portraits'],
  utm_content: ['bio', 'story', 'post', 'profile', 'qr', 'portfolio', 'contact'],
} as const;
const referralOrigins = new Set(['https://www.instagram.com', 'https://l.instagram.com', 'https://t.me', 'https://www.google.com', 'https://www.bing.com', 'https://www.facebook.com', 'https://l.facebook.com', 'https://duckduckgo.com', 'https://www.pinterest.com']);
export const redirectPaths = new Set(['/', '/uk', '/uk/', '/blog', '/blog/', '/uk/blog', '/uk/blog/']);
export function safePage(pathname: string, search = '') {
  const candidate = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  const known = Object.prototype.hasOwnProperty.call(pageMetadata, candidate);
  const path = known ? candidate : '/404';
  const page = known ? pageMetadata[path] : undefined;
  const query = new URLSearchParams();
  if (known) {
    const input = new URLSearchParams(search);
    for (const [key, allowed] of Object.entries(campaignValues)) {
      const values = input.getAll(key);
      if (values.length === 1 && values[0].length <= 48 && /^[a-z]+(?:-[a-z]+)*$/.test(values[0]) && (allowed as readonly string[]).includes(values[0])) query.set(key, values[0]);
    }
  }
  const encoded = query.toString();
  return { path, page_location: SITE_URL + path + (encoded ? '?' + encoded : ''),
    page_title: (page?.title ?? 'Page not found') + ' — ' + SITE_NAME,
    language: pathname.startsWith('/uk/') ? 'uk' as const : 'en' as const,
    campaign: Object.fromEntries(query) };
}
export function safeReferrer(value: string) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return '';
    if (url.origin === SITE_URL) return Object.prototype.hasOwnProperty.call(pageMetadata, url.pathname) ? SITE_URL + url.pathname : '';
    return referralOrigins.has(url.origin) ? url.origin + '/' : '';
  } catch { return ''; }
}
