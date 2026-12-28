// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useViewportReveal } from '../src/hooks/useViewportReveal';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function Fixture({ revision = 'all', enabled = true }) {
  const ref = useViewportReveal<HTMLElement>(revision, enabled);
  return <section ref={ref}><a href="#first" data-motion-item="">First <span>detail</span></a><a href="#second" data-motion-item="">Second</a></section>;
}
function setup({ top = 2000, reduced = false, failObserve = false } = {}) {
  let callback: IntersectionObserverCallback;
  const media = { matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  const observe = vi.fn((node: Element) => { if (failObserve && node.textContent === 'Second') throw Error('observer failure'); });
  const unobserve = vi.fn(); const disconnect = vi.fn();
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) { callback = cb; }
    observe = observe; unobserve = unobserve; disconnect = disconnect;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
  return { media, observe, unobserve, disconnect, enter: (target: Element) => callback!([{ target, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver) };
}
it('keeps all content visible without IntersectionObserver', () => {
  setup(); vi.stubGlobal('IntersectionObserver', undefined); render(<Fixture />);
  expect(document.querySelector('[data-motion-pending]')).toBeNull(); expect(screen.getAllByRole('link')).toHaveLength(2);
});
it('fails open if observer construction fails', () => {
  setup(); vi.stubGlobal('IntersectionObserver', class { constructor() { throw Error('unsupported'); } }); render(<Fixture />);
  expect(document.querySelector('[data-motion-pending]')).toBeNull();
});
it('fails open for all items if observing a later item fails', () => {
  const observer = setup({ failObserve: true }); render(<Fixture />);
  expect(document.querySelector('[data-motion-pending]')).toBeNull(); expect(observer.disconnect).toHaveBeenCalled();
});
it.each([{ reduced: true, top: 2000 }, { reduced: false, top: 10 }])('does not hide reduced-motion or first-viewport content: %o', options => {
  const observer = setup(options); render(<Fixture />); expect(observer.observe).not.toHaveBeenCalled(); expect(document.querySelector('[data-motion-pending]')).toBeNull();
});
it('reveals each eligible item only once during ordinary scrolling', () => {
  const observer = setup(); const view = render(<Fixture />); const first = screen.getAllByRole('link')[0];
  expect(first.hasAttribute('data-motion-pending')).toBe(true); observer.enter(first);
  expect(first.hasAttribute('data-motion-pending')).toBe(false); expect(observer.unobserve).toHaveBeenCalledWith(first);
  view.rerender(<Fixture />); expect(observer.observe).toHaveBeenCalledTimes(2); expect(first.hasAttribute('data-motion-pending')).toBe(false);
});
it('reveals an interactive item immediately when a descendant receives focus', () => {
  setup(); render(<Fixture />); fireEvent.focusIn(screen.getByText('detail')); expect(screen.getAllByRole('link')[0].hasAttribute('data-motion-pending')).toBe(false);
});
it('reveals all items when motion preference changes and removes listeners on cleanup', () => {
  const observer = setup(); const view = render(<Fixture />); observer.media.addEventListener.mock.calls[0][1]();
  expect(document.querySelector('[data-motion-pending]')).toBeNull(); view.unmount();
  expect(observer.disconnect).toHaveBeenCalled(); expect(observer.media.removeEventListener).toHaveBeenCalled();
});
it('clears pending state when filtering disables reveal and does not replay seen items', () => {
  const observer = setup(); const view = render(<Fixture />); view.rerender(<Fixture revision="portrait" enabled={false} />);
  expect(document.querySelector('[data-motion-pending]')).toBeNull(); expect(observer.disconnect).toHaveBeenCalled();
  view.rerender(<Fixture revision="all" />); expect(document.querySelector('[data-motion-pending]')).toBeNull();
});
