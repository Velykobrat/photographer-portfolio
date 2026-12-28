// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Footer from '../src/components/Footer/Footer';

afterEach(() => { cleanup(); vi.useRealTimers(); });
it.each([2025, 2026, 2027, 2028, 2035])('uses a 2027 minimum and follows future years (%i)', year => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(year, 5, 15));
  render(<MemoryRouter><Footer /></MemoryRouter>);
  expect(screen.getByText('© '+Math.max(2027,year)+' MK PHOTOGRAPHY')).toBeTruthy();
});
function Location() { return <output>{useLocation().pathname}</output>; }
it.each([
  {path:'/contacts', label:'Designed & developed by'},
  {path:'/uk/contacts', label:'Дизайн і розробка'},
])('keeps text and original logo inside one safe external link on $path', ({path,label}) => {
  render(<MemoryRouter initialEntries={[path]}><Footer /><Location /></MemoryRouter>);
  const link=screen.getByRole('link',{name:new RegExp(label + '\\s*BeBetter')});
  expect(link.getAttribute('href')).toBe('https://bebetter-development.vercel.app/');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  expect(within(link).getByText(label)).toBeTruthy();
  expect(within(link).getByAltText('BeBetter').getAttribute('src')).toContain('developer-logo.svg');
  expect(link.querySelector('a,button')).toBeNull();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  // Cancel the browser's external action while verifying that React routing is untouched.
  link.addEventListener('click', event=>event.preventDefault(), {once:true}); link.click();
  expect(screen.getByRole('status').textContent).toBe(path);
});
