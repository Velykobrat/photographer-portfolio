import { describe, expect, it } from 'vitest';
import config from '../vercel.json';
import { SITE_URL } from '../src/data/site';

const wwwRule = config.redirects.find(rule => rule.source === '/:path*')!;
const apex = new URL(SITE_URL).hostname;

describe('canonical hostname routing', () => {
  it('permanently redirects only the exact www hostname to the canonical apex', () => {
    expect(config.redirects[0]).toBe(wwwRule);
    expect(wwwRule.permanent).toBe(true);
    expect(wwwRule.has).toHaveLength(1);
    expect(wwwRule.has![0].type).toBe('host');
    const matchHost = new RegExp(`^(?:${wwwRule.has![0].value})$`);
    expect(matchHost.test(`www.${apex}`)).toBe(true);
    expect(matchHost.test(apex)).toBe(false);
    expect(matchHost.test('photographer-portfolio-chi.vercel.app')).toBe(false);
    expect(matchHost.test('preview-project.vercel.app')).toBe(false);
    expect(matchHost.test(`other.www.${apex}`)).toBe(false);
    expect(matchHost.test(`wwwX${apex.replaceAll('.', 'Y')}`)).toBe(false);
  });

  it.each(['/', '/uk/collections/inlight', '/api/contact', '/api/social-preview', '/sitemap.xml', '/robots.txt'])(
    'preserves the full path capture for %s without replacing the query string', pathname => {
      expect(wwwRule.source).toBe('/:path*');
      expect(wwwRule.destination).toBe(`${SITE_URL}/:path*`);
      // Vercel forwards the incoming query when the destination has no query override.
      expect(new URL(wwwRule.destination).search).toBe('');
      const target = new URL(wwwRule.destination.replace(':path*', pathname.slice(1)));
      expect(target.origin).toBe(SITE_URL);
      expect(target.pathname).toBe(pathname);
    },
  );

  it('retains all four original path redirects and clean prerendered routes', () => {
    expect(config.cleanUrls).toBe(true);
    expect(config.redirects.filter(rule => rule.source !== '/:path*')).toEqual([
      { source: '/', destination: '/home', permanent: true },
      { source: '/blog', destination: '/journal', permanent: true },
      { source: '/uk', destination: '/uk/home', permanent: true },
      { source: '/uk/blog', destination: '/uk/journal', permanent: true },
    ]);
    expect(config).not.toHaveProperty('rewrites');
    expect(config.redirects.some(rule => !rule.has && rule.source.startsWith('/api'))).toBe(false);
  });
});
