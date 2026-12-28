// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Home from '../src/pages/Home/Home';
import Blog from '../src/pages/Blog/Blog';
import JournalArticle from '../src/pages/JournalArticle/JournalArticle';
import { getJournalArticles } from '../src/data/journalArticles';

afterEach(cleanup);
it.each([{ path: '/home', title: 'Portrait & fashion photographer in Kyiv' }, { path: '/uk/home', title: 'Фотограф портретів та моди в Києві' }])('preserves Home hero priority, CTA routes and localized H1 on $path', ({path,title}) => {
  render(<MemoryRouter initialEntries={[path]}><Home /></MemoryRouter>);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
  const hero = document.querySelector('main > img')!;
  expect(hero.getAttribute('loading')).toBe('eager'); expect(hero.getAttribute('fetchpriority')).toBe('high'); expect(hero.getAttribute('srcset')).toContain('w_2200');
  expect(screen.getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(path.startsWith('/uk')?['/uk/collections','/uk/contacts']:['/collections','/contacts']);
});
it.each(['','/uk'])('uses one accessible whole-card link per Journal article in %s', async prefix => {
  const articles = getJournalArticles(prefix ? 'uk':'en');
  render(<MemoryRouter initialEntries={[prefix+'/journal']}><Routes><Route path={prefix+'/journal'} element={<Blog />} /><Route path={prefix+'/journal/:slug'} element={<JournalArticle />} /></Routes></MemoryRouter>);
  const cards=screen.getAllByRole('article'); expect(cards).toHaveLength(articles.length);
  cards.forEach((card,index)=>{
    expect(within(card).getAllByRole('link')).toHaveLength(1); const link=within(card).getByRole('link', {name:articles[index].title});
    expect(link.querySelector('a,button,input')).toBeNull(); expect(link.getAttribute('href')).toBe(prefix+'/journal/'+articles[index].slug);
    expect(within(link).getByRole('heading',{level:2}).textContent).toBe(articles[index].title);
    expect(within(link).getByText(prefix?'Читати історію':'Read story')).toBeTruthy();
  });
  expect(cards[0].querySelector('img')!.getAttribute('loading')).toBe('eager'); expect(cards[0].hasAttribute('data-motion-item')).toBe(false);
  await userEvent.setup().click(within(cards[0]).getByRole('link'));
  expect(screen.getByRole('heading',{level:1}).textContent).toBe(articles[0].title);
});
it.each(['','/uk'])('keeps direct article routes, eager cover and immediate body copy in %s', prefix => {
  const article=getJournalArticles(prefix?'uk':'en')[0];
  render(<MemoryRouter initialEntries={[prefix+'/journal/'+article.slug]}><Routes><Route path={prefix+'/journal/:slug'} element={<JournalArticle />} /></Routes></MemoryRouter>);
  expect(screen.getByRole('heading',{level:1}).textContent).toBe(article.title);
  expect(screen.getByText(article.questions[0].answer).closest('[data-motion-item]')).toBeNull();
  const cover=document.querySelector('main > div > img')!; expect(cover.getAttribute('loading')).toBe('eager'); expect(cover.getAttribute('fetchpriority')).toBe('high');
  expect(document.querySelector('main > header a')!.getAttribute('href')).toBe(prefix+'/journal');
});
