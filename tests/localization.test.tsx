// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppContent } from '../src/App';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('keeps Ukrainian routes during navigation and offers the same English page', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<MemoryRouter initialEntries={['/uk/contacts']}><AppContent /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Switch to English' }).getAttribute('href')).toBe('/contacts');
  const user = userEvent.setup();
  await user.click(screen.getByRole('link', { name: 'Портфоліо' }));
  expect(screen.getByRole('heading', { name: 'Портфоліо' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Switch to English' }).getAttribute('href')).toBe('/collections');
  expect(document.documentElement.lang).toBe('uk');
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('/uk/collections');
});

it('sends stable API values from Ukrainian labels and translates backend errors', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const fetch = vi.fn().mockResolvedValue(Response.json({ error: 'Too many requests. Please try again later or contact me directly.' }, { status: 429 }));
  vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter initialEntries={['/uk/contacts']}><AppContent /></MemoryRouter>);
  expect(screen.getByText('Портретні, fashion, персональні та комерційні зйомки в Києві. Залиште контакт і кілька деталей — решту обговоримо особисто.')).toBeTruthy();
  expect(screen.queryByText('Зв’яжімося')).toBeNull();
  expect(screen.queryByText('Залишити заявку')).toBeNull();
  expect(screen.getByText('Що хочете зняти?')).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'Можна зв’язатися зі мною щодо цієї заявки.' }).hasAttribute('required')).toBe(true);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '+ Додати деталі зйомки' }));
  expect(screen.getByRole('textbox', { name: 'Є побажання?' }).getAttribute('placeholder')).toBeNull();
  await user.click(screen.getByRole('button', { name: '− Сховати деталі' }));
  await user.type(screen.getByLabelText('Ваше ім’я', { exact: false }), 'Олексій');
  await user.type(screen.getByLabelText('Як з вами зв’язатися?', { exact: false }), '@alex');
  await user.click(screen.getByRole('button', { name: 'Портретна' }));
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Обговорити зйомку →' }));
  await screen.findByText('Забагато заявок. Спробуйте пізніше або зв’яжіться зі мною напряму.');
  expect(JSON.parse(fetch.mock.calls[0][1].body).shootType).toBe('Portrait');
  expect((screen.getByLabelText('Ваше ім’я', { exact: false }) as HTMLInputElement).value).toBe('Олексій');
});

it('uses article metadata and changes back to website metadata on navigation', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<MemoryRouter initialEntries={['/journal/beyond-the-frame']}><AppContent /></MemoryRouter>);
  expect(screen.getByText('My creative spark.')).toBeTruthy();
  expect(document.head.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('article');
  await userEvent.setup().click(screen.getByRole('link', { name: 'Contact', exact: true }));
  await waitFor(() => expect(document.head.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('website'));
  expect(document.documentElement.lang).toBe('en');
  expect(JSON.parse(document.getElementById('page-schema')!.textContent!)['@type']).toBe('WebSite');
});


it.each([
  [
    "/collections",
    "Portrait, fashion, personal and commercial photography in Kyiv — selected series by MK Photography.",
    "Portfolio"
  ],
  [
    "/uk/collections",
    "Портретні, fashion, персональні та комерційні зйомки в Києві — вибрані серії MK Photography.",
    "Портфоліо"
  ],
  [
    "/contacts",
    "Portrait, fashion, personal and commercial shoots in Kyiv. Leave your contact and a few details — we’ll discuss the rest personally.",
    "Let's create something together."
  ],
  [
    "/uk/contacts",
    "Портретні, fashion, персональні та комерційні зйомки в Києві. Залиште контакт і кілька деталей — решту обговоримо особисто.",
    "Створімо щось разом."
  ]
])('renders the editorial intro and unchanged H1 at %s', (path, description, heading) => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<MemoryRouter initialEntries={[path]}><AppContent /></MemoryRouter>);
  const paragraph = screen.getByText(description, { exact: true });
  expect(paragraph.tagName).toBe('P');
  const h1 = screen.getByRole('heading', { level: 1 });
  const headingText = Array.from(h1.childNodes).map(node => node.nodeName === 'BR' ? ' ' : node.textContent).join('');
  expect(headingText.replace(/\s+/g, ' ').trim()).toBe(heading);
  if (path.endsWith('/collections')) expect(h1.nextElementSibling).toBe(paragraph);
  if (path.startsWith('/uk/')) {
    expect(paragraph.textContent).toContain('в Києві');
    expect(paragraph.textContent).not.toContain('у Києві');
  }
});
