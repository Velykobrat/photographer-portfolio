// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { catalogue } = vi.hoisted(() => ({ catalogue: [
  { slug: 'middle', title: 'Middle', titleUk: 'Середня', order: 20 },
  { slug: 'last', title: 'Last', titleUk: 'Остання', order: 30 },
  { slug: 'first', title: 'First', titleUk: 'Перша', order: 10 },
].map(item => ({ ...item, category: 'portrait', coverPublicId: 'cover', cloudinaryTag: '',
  descriptionEn: 'A considered portrait series.' as string | undefined, descriptionUk: 'Серія портретів.' as string | undefined,
  photos: [{ _key: 'photo', asset: { _ref: 'image-abcdef123456-1200x1800-jpg' }, altUk: 'Портрет', altEn: 'Portrait' }],
})) }));
vi.mock('../src/data/portfolioSeries', () => ({ portfolioSeries: catalogue }));
import Series from '../src/pages/Series/Series';

const original = [...catalogue];
afterEach(() => { cleanup(); catalogue.splice(0, catalogue.length, ...original); });

function showSeries(prefix: string, current: string) {
  return render(<MemoryRouter initialEntries={[`${prefix}/collections/${current}`]}><Routes>
    <Route path={`${prefix}/collections/:slug`} element={<Series />} />
    <Route path={`${prefix}/contacts`} element={<h1>Contact target</h1>} />
  </Routes></MemoryRouter>);
}

it.each(['', '/uk'].flatMap(prefix => [
  { prefix, current: 'first', previous: 'last', next: 'middle' },
  { prefix, current: 'middle', previous: 'first', next: 'last' },
  { prefix, current: 'last', previous: 'middle', next: 'first' },
]))('links from $prefix/$current to previous $previous and next $next', ({ prefix, current, previous, next }) => {
  showSeries(prefix, current);
  const nav = screen.getByRole('navigation', { name: prefix ? 'Навігація серіями' : 'Series navigation' });
  const links = within(nav).getAllByRole('link');
  expect(links).toHaveLength(2);
  for (const [index, slug, label] of [
    [0, previous, prefix ? '← ПОПЕРЕДНЯ СЕРІЯ' : '← PREVIOUS SERIES'],
    [1, next, prefix ? 'НАСТУПНА СЕРІЯ →' : 'NEXT SERIES →'],
  ] as const) {
    const link = links[index];
    const series = catalogue.find(item => item.slug === slug)!;
    expect(link.getAttribute('href')).toBe(`${prefix}/collections/${slug}`);
    expect(link.getAttribute('href')).not.toBe(`${prefix}/collections/${current}`);
    expect(within(link).getByText(label, { exact: true })).toBeTruthy();
    expect(within(link).getByText(prefix ? series.titleUk : series.title, { exact: true })).toBeTruthy();
    const image = screen.getByAltText(prefix ? 'Портрет' : 'Portrait');
    expect(image.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  const cta = screen.getByRole('link', { name: prefix ? 'Обговорити зйомку →' : 'Discuss the shoot →' });
  expect(cta.tagName).toBe('A');
  expect(cta.getAttribute('href')).toBe(`${prefix}/contacts`);
  expect(screen.getByText(prefix ? 'Подобається цей стиль?' : 'Like this style?')).toBeTruthy();
});

it.each(['', '/uk'])('keeps the contact CTA without self-links for a single series on $s', prefix => {
  catalogue.splice(1);
  showSeries(prefix, 'middle');
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.getByRole('link', { name: prefix ? 'Обговорити зйомку →' : 'Discuss the shoot →' }).getAttribute('href')).toBe(`${prefix}/contacts`);
});

it('uses the other project for both directions when there are only two series', () => {
  catalogue.splice(2);
  showSeries('', 'middle');
  const nav = screen.getByRole('navigation', { name: 'Series navigation' });
  expect(within(nav).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/collections/last', '/collections/last']);
});

it('preserves full long localized titles and semantic navigation on click', async () => {
  const title = 'Довга назва серії '.repeat(6).trim();
  catalogue[1] = { ...catalogue[1], titleUk: title };
  showSeries('/uk', 'first');
  const nav = screen.getByRole('navigation', { name: 'Навігація серіями' });
  const previous = within(nav).getAllByRole('link')[0];
  expect(within(previous).getByText(title, { exact: true })).toBeTruthy();
  const user = userEvent.setup();
  await user.click(previous);
  expect(screen.getByRole('heading', { name: title })).toBeTruthy();
  await user.click(screen.getByRole('link', { name: 'Обговорити зйомку →' }));
  expect(screen.getByRole('heading', { name: 'Contact target' })).toBeTruthy();
});

it('renders a lazy, dimensioned Next preview inside the one localized link and falls back on error', () => {
  showSeries('/uk', 'first');
  const nav = screen.getByRole('navigation', { name: 'Навігація серіями' });
  const next = within(nav).getAllByRole('link')[1]; const image = next.querySelector('img')!;
  expect(image.getAttribute('loading')).toBe('lazy'); expect(image.getAttribute('width')).toBe('1200'); expect(image.getAttribute('height')).toBe('675');
  expect(image.alt).toBe(''); expect(image.src).toContain('w_1200,h_675');
  fireEvent.error(image); expect(next.querySelector('img')).toBeNull();
  expect(within(next).getByText('Середня')).toBeTruthy(); expect(next.getAttribute('href')).toBe('/uk/collections/middle');
});
it('uses a text-only Next link when no cover exists', () => {
  catalogue[0] = { ...catalogue[0], coverPublicId: '' }; showSeries('', 'first');
  const nav = screen.getByRole('navigation', { name: 'Series navigation' });
  const next = within(nav).getAllByRole('link')[1]; expect(next.querySelector('img')).toBeNull(); expect(within(next).getByText('Middle')).toBeTruthy();
});
it.each(['', '/uk'])('preserves the centered intro, optional description and count in %s', prefix => {
  const view = showSeries(prefix, 'middle');
  const h1 = screen.getByRole('heading', { level: 1 }); const header = h1.parentElement!;
  expect(h1.textContent).toBe(prefix ? 'Середня' : 'Middle');
  expect(within(header).getByText(prefix ? 'Серія портретів.' : 'A considered portrait series.')).toBeTruthy();
  expect(within(header).getByText(prefix ? '1 фотографія' : '1 photograph')).toBeTruthy();
  expect(within(header).getByRole('link').getAttribute('href')).toBe(prefix + '/collections');
  view.unmount(); catalogue[0] = { ...catalogue[0], descriptionEn: undefined, descriptionUk: undefined };
  showSeries(prefix, 'middle'); expect(screen.queryByText(prefix ? 'Серія портретів.' : 'A considered portrait series.')).toBeNull();
  expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
});
