// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Card from '../src/components/Card/Card';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const props = { image: 'photo.jpg', alt: 'Portrait', onClick: vi.fn() };
function setup(reduced = false, top = 2000) {
  let callback: IntersectionObserverCallback;
  const disconnect = vi.fn(); const observe = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) { callback = cb; }
    observe = observe; disconnect = disconnect;
  });
  const motion = { matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal('matchMedia', vi.fn(() => motion));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
  return { disconnect, observe, motion, enter: () => callback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver) };
}
it('reveals an offscreen photograph once and disconnects on entry and unmount', () => {
  const observer = setup(); const view = render(<MemoryRouter><Card {...props} /></MemoryRouter>);
  const card = screen.getByRole('button'); expect(card.getAttribute('data-reveal')).toBe('pending');
  observer.enter(); expect(card.hasAttribute('data-reveal')).toBe(false); expect(observer.disconnect).toHaveBeenCalledOnce();
  view.rerender(<MemoryRouter><Card {...props} /></MemoryRouter>); expect(observer.observe).toHaveBeenCalledOnce();
  view.unmount(); expect(observer.motion.removeEventListener).toHaveBeenCalled();
});
it.each([{ reduced: true, top: 2000, priority: false }, { reduced: false, top: 10, priority: false }, { reduced: false, top: 2000, priority: true }])('leaves reduced-motion, initially visible and priority photographs immediately visible: %o', ({ reduced, top, priority }) => {
  const observer = setup(reduced, top); render(<MemoryRouter><Card {...props} priority={priority} /></MemoryRouter>);
  expect(screen.getByRole('button').hasAttribute('data-reveal')).toBe(false); expect(observer.observe).not.toHaveBeenCalled();
  if (priority) { expect(screen.getByAltText('Portrait').getAttribute('loading')).toBe('eager'); expect(screen.getByAltText('Portrait').getAttribute('fetchpriority')).toBe('high'); }
});
it('keeps content visible without IntersectionObserver and on reduced-motion changes', () => {
  const observer = setup(); const view = render(<MemoryRouter><Card {...props} /></MemoryRouter>);
  observer.motion.addEventListener.mock.calls[0][1](); expect(screen.getByRole('button').hasAttribute('data-reveal')).toBe(false);
  view.unmount(); vi.stubGlobal('IntersectionObserver', undefined);
  render(<MemoryRouter><Card {...props} /></MemoryRouter>); expect(screen.getByRole('button').hasAttribute('data-reveal')).toBe(false);
});
it('disconnects an offscreen observer when the gallery is removed', () => {
  const observer = setup(); const view = render(<MemoryRouter><Card {...props} /></MemoryRouter>);
  view.unmount(); expect(observer.disconnect).toHaveBeenCalledOnce();
});

it('reveals a pending card immediately when reached by keyboard focus', () => {
  const observer = setup(); render(<MemoryRouter><Card {...props} /></MemoryRouter>);
  const card = screen.getByRole('button'); fireEvent.focus(card);
  expect(card.hasAttribute('data-reveal')).toBe(false); expect(observer.disconnect).toHaveBeenCalledOnce();
});
