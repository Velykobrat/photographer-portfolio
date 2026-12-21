import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { pageMetadata, SITE_URL } = await import(pathToFileURL(resolve('node_modules/.cache/portfolio-ssr/entry-server.js')).href);
const legacyHostname = 'photographer-portfolio-chi.vercel.app';
const css = (await Promise.all((await readdir('dist/assets')).filter(file => file.endsWith('.css')).map(file => readFile(`dist/assets/${file}`, 'utf8')))).join('');
for (const [path, metadata] of Object.entries(pageMetadata)) {
  const html = await readFile(`dist${path}.html`, 'utf8');
  assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1, path);
  assert.equal((html.match(/<title>/g) ?? []).length, 1, path);
  assert.ok(!html.includes(legacyHostname), `Legacy canonical hostname: ${path}`);
  assert.ok(html.includes(`rel="canonical" href="${SITE_URL}${path}"`), path);
  assert.ok(html.includes(`property="og:url" content="${SITE_URL}${path}"`), path);
  for (const language of ['en', 'uk', 'x-default']) {
    assert.ok(html.includes(`hreflang="${language}" href="${SITE_URL}/`), `Missing canonical language alternate: ${path}`);
  }
  const schemaMatch = html.match(/<script id="page-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(schemaMatch, `Missing structured data: ${path}`);
  const schema = JSON.parse(schemaMatch[1]);
  for (const value of [schema.url, schema.mainEntityOfPage, schema.publisher?.url].filter(Boolean)) {
    assert.equal(new URL(value).origin, SITE_URL, `Wrong structured-data domain: ${path}`);
  }
  assert.ok(html.includes(`href="${SITE_URL}${path}"`), path);
  assert.ok(html.includes(`lang="${metadata.language}"`), path);
  assert.ok(html.includes('<h1'), `No prerendered heading: ${path}`);
  assert.ok(!html.includes('/src/img/'), `Development image URL: ${path}`);
  for (const [, classList] of html.matchAll(/class="([^"]+)"/g)) {
    for (const name of classList.split(' ').filter(name => name.startsWith('_'))) assert.ok(css.includes(`.${name}`), `SSR/CSS mismatch: ${name}`);
  }
  for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"?]+)"/g)) await readFile(`dist${asset}`);
}
assert.ok((await readFile('dist/404.html', 'utf8')).includes('noindex, follow'));
assert.ok((await readFile('dist/robots.txt', 'utf8')).includes(`${SITE_URL}/sitemap.xml`));
const sitemap = await readFile('dist/sitemap.xml', 'utf8');
assert.ok(!sitemap.includes(legacyHostname));
for (const [, value] of sitemap.matchAll(/(?:<loc>|href=")([^<"]+)/g)) {
  assert.equal(new URL(value).origin, SITE_URL, 'Wrong sitemap domain');
}
assert.ok(!(await readFile('dist/robots.txt', 'utf8')).includes(legacyHostname));
console.log(`Verified initial HTML, headings, metadata and assets for ${Object.keys(pageMetadata).length} pages.`);
