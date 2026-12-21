import { describe, expect, it } from 'vitest';
import { pageMetadata, alternatePaths } from '../src/data/pageMetadata';
import { getJournalArticles } from '../src/data/journalArticles';
import { renderHead, renderSitemap } from '../src/seoMarkup';
import { basePath, getLanguage, localizedPath } from '../src/localization';
import { SITE_URL } from '../src/data/site';

describe('localized SEO', () => {
  it.each([
  {
    "path": "/home",
    "title": "Portrait & Fashion Photographer in Kyiv",
    "description": "Portrait, fashion and personal photography in Kyiv by MK Photography. Explore selected work and book a portrait or fashion photo shoot."
  },
  {
    "path": "/collections",
    "title": "Portrait & Fashion Photography Portfolio in Kyiv",
    "description": "Explore portrait, fashion, personal and commercial photography by MK Photography in Kyiv. View selected series and find inspiration for your next shoot."
  },
  {
    "path": "/contacts",
    "title": "Book a Photographer in Kyiv",
    "description": "Book a portrait, fashion, personal or commercial photo shoot with MK Photography in Kyiv. Send your idea, preferred date and contact details."
  },
  {
    "path": "/journal",
    "title": "Photography Journal — Stories & Behind the Scenes",
    "description": "Photography stories, conversations and behind-the-scenes notes from MK Photography about portraits, fashion, creative work and people behind the frame."
  },
  {
    "path": "/uk/home",
    "title": "Фотограф в Києві — портрети та fashion",
    "description": "Портретна, fashion та персональна фотосесія в Києві від MK Photography. Перегляньте портфоліо та замовте зйомку."
  },
  {
    "path": "/uk/collections",
    "title": "Портфоліо фотографа в Києві",
    "description": "Портретні, fashion, персональні та комерційні фотосесії MK Photography в Києві. Перегляньте вибрані серії та стиль фотографа."
  },
  {
    "path": "/uk/contacts",
    "title": "Замовити фотосесію в Києві",
    "description": "Замовте портретну, fashion, персональну або комерційну фотосесію MK Photography в Києві. Опишіть ідею, бажану дату та залиште контакти."
  },
  {
    "path": "/uk/journal",
    "title": "Журнал фотографа — історії та закулісся",
    "description": "Історії про фотографію, людей і закулісся зйомок MK Photography: портрети, fashion, творчі проєкти та моменти за кадром."
  }
])('uses the intended static metadata for $path', ({ path, title, description }) => {
    const page = pageMetadata[path];
    expect(page.title).toBe(title);
    expect(page.description).toBe(description);
    const head = renderHead(path, page);
    const finalTitle = title + ' — MK Photography';
    const encodedTitle = finalTitle.replace(/&/g, '&amp;');
    expect(head).toContain('<title>' + encodedTitle + '</title>');
    expect(head).toContain('property="og:title" content="' + encodedTitle + '"');
    expect(head).toContain('name="twitter:title" content="' + encodedTitle + '"');
    expect(finalTitle.match(/MK Photography/g)).toHaveLength(1);
    for (const attribute of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      expect(head).toContain(attribute + ' content="' + description + '"');
    }
    if (path.startsWith('/uk/')) {
      expect(title + description).not.toContain('у Києві');
      if (path !== '/uk/journal') expect(description).toContain('в Києві');
    }
  });

  it('uses the apex production domain as the single canonical origin', () => {
    expect(SITE_URL).toBe('https://marikristel.com');
  });
  it('provides reciprocal alternates and a self canonical for every real page', () => {
    for (const [path, page] of Object.entries(pageMetadata)) {
      const head = renderHead(path, page);
      expect(head).toContain(`rel="canonical" href="${SITE_URL}${path}"`);
      const alternates = alternatePaths(path)!;
      expect(head).toContain(`hreflang="en" href="${SITE_URL}${alternates.en}"`);
      expect(head).toContain(`hreflang="uk" href="${SITE_URL}${alternates.uk}"`);
      expect(head).toContain(`hreflang="x-default" href="${SITE_URL}${alternates.en}"`);
      expect(head).toContain(`property="og:url" content="${SITE_URL}${path}"`);
      expect(pageMetadata[alternates.en]).toBeDefined();
      expect(pageMetadata[alternates.uk]).toBeDefined();
    }
  });
  it('includes all real pages in the sitemap without redirects or error pages', () => {
    const xml = renderSitemap();
    expect((xml.match(/<loc>/g) ?? []).length).toBe(Object.keys(pageMetadata).length);
    expect(xml).not.toContain('/404');
    expect(xml).not.toContain('/blog');
    expect(xml).toContain('xmlns:xhtml=');
    for (const [, url] of xml.matchAll(/(?:<loc>|href=")([^<"]+)/g)) {
      expect(new URL(url).origin).toBe(SITE_URL);
    }
    expect(xml).not.toContain('photographer-portfolio-chi.vercel.app');
  });
  it('migrates WebSite, Series and Journal structured-data URLs in both languages', () => {
    for (const [path, page] of Object.entries(pageMetadata)) {
      const schema = page.schema as { url?: string; mainEntityOfPage?: string; publisher?: { url: string } };
      for (const url of [schema.url, schema.mainEntityOfPage, schema.publisher?.url].filter(Boolean)) {
        expect(new URL(url!).origin).toBe(SITE_URL);
      }
      if (path.includes('/collections/')) expect(schema.url).toBe(`${SITE_URL}${path}`);
      if (page.type === 'article') {
        expect(schema.mainEntityOfPage).toBe(`${SITE_URL}${path}`);
        expect(schema.publisher?.url).toBe(SITE_URL);
      }
      expect(renderHead(path, page)).not.toContain('photographer-portfolio-chi.vercel.app');
    }
  });
  it('escapes user-facing content and script delimiters in generated HTML', () => {
    const head = renderHead('/home', { ...pageMetadata['/home'], title: '"<hello>', schema: { text: '</script>' } });
    expect(head).toContain('&quot;&lt;hello&gt;');
    expect(head).toContain('\\u003c/script>');
  });
  it('preserves the current page when switching languages', () => {
    expect(localizedPath(basePath('/uk/collections/inlight'), 'en')).toBe('/collections/inlight');
    expect(getLanguage('/ukraine')).toBe('en');
    expect(alternatePaths('/nonexistent')).toBeNull();
  });
  it('contains complete English translations and Ukrainian titles for both articles', () => {
    const english = getJournalArticles('en');
    const ukrainian = getJournalArticles('uk');
    english.forEach((article, index) => {
      expect(article.questions.length).toBe(ukrainian[index].questions.length);
      expect(JSON.stringify([article.subtitle, article.excerpt, article.intro, article.questions, article.closing])).not.toMatch(/[а-яіїєґ]/i);
      expect(ukrainian[index].title).toMatch(/[а-яіїєґ]/i);
    });
  });
});
