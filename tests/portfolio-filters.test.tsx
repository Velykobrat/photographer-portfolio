// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { catalogue } = vi.hoisted(() => ({ catalogue:
  ['portrait', 'fashion', 'personal', 'commercial'].map((category, order) => ({
    slug: `${category}-series`, title: `${category} series`, category,
    order, coverPublicId: 'test-cover', cloudinaryTag: `series-${category}`,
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
