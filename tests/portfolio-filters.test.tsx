// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { catalogue } = vi.hoisted(() => ({ catalogue:
  ['portrait', 'fashion', 'personal', 'commercial'].map((category, order) => ({
    slug: `${category}-series`, title: `${category} series`, category,
    order, featured: order === 0, coverPublicId: 'test-cover', cloudinaryTag: `series-${category}`,
  })),
}));
vi.mock('../src/data/portfolioSeries', () => ({ portfolioSeries: catalogue }));
import Collections from '../src/pages/Collections/Collections';

const original = [...catalogue];
afterEach(() => { cleanup(); catalogue.splice(0, catalogue.length, ...original); });

it.each([
  { path: '/collections', labels: ['Portrait', 'Fashion', 'Personal', 'Commercial'], all: 'All' },
  { path: '/uk/collections', labels: ['Портретна', 'Мода', 'Особиста', 'Комерційна'], all: 'Усі' },
])('filters the four supported categories on $path', async ({ path, labels, all }) => {
  catalogue.reverse();
  render(<MemoryRouter initialEntries={[path]}><Collections /></MemoryRouter>);
  const user = userEvent.setup();
  expect(screen.getAllByRole('button').map(button => button.textContent?.trim())).toEqual([all, ...labels]);
  expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(original.map(item => `${path}/${item.slug}`));
  for (const [index, category] of ['portrait', 'fashion', 'personal', 'commercial'].entries()) {
    const filter = screen.getByRole('button', { name: labels[index], exact: true });
    await user.click(filter);
    expect(filter.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: `${category} series` })).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link').getAttribute('href')).toBe(`${path}/${category}-series`);
  }
  await user.click(screen.getByRole('button', { name: all, exact: true }));
  expect(screen.getAllByRole('link')).toHaveLength(4);
});

it('shows only filters represented by existing series', () => {
  catalogue.splice(1);
  render(<MemoryRouter initialEntries={['/collections']}><Collections /></MemoryRouter>);
  expect(screen.getAllByRole('button').map(button => button.textContent?.trim())).toEqual(['All', 'Portrait']);
  expect(screen.getAllByRole('link')).toHaveLength(1);
});

it.each(['', '/uk'])('keeps featured logic, focus and unique results through rapid repeated filtering in %s', prefix => {
  render(<MemoryRouter initialEntries={[prefix+'/collections']}><Collections /></MemoryRouter>);
  const buttons=screen.getAllByRole('button');
  const featured=document.querySelector('a[class*="featuredCard"]')!;
  expect(featured.getAttribute('href')).toBe(prefix+'/collections/portrait-series');
  expect(featured.querySelector('img')!.getAttribute('loading')).toBe('eager');
  expect(featured.querySelector('img')!.getAttribute('fetchpriority')).toBe('high');
  for(const index of [2,4,1,3,2,0,4,0]) {
    buttons[index].focus(); fireEvent.click(buttons[index]);
    expect(document.activeElement).toBe(buttons[index]); expect(buttons[index].getAttribute('aria-pressed')).toBe('true');
    const links=screen.getAllByRole('link');expect(links).toHaveLength(index===0?4:1);
    expect(new Set(links.map(link=>link.getAttribute('href'))).size).toBe(links.length);
    expect(document.querySelector('[data-motion-pending]')).toBeNull();
    expect(document.querySelectorAll('a[class*="featuredCard"]').length).toBe(index===0?1:0);
  }
});
