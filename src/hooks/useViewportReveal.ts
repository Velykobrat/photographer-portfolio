import { useEffect, useRef } from 'react';

// Progressive enhancement only: SSR and unsupported browsers never receive a hidden state.
export function useViewportReveal<T extends HTMLElement>(revision?: string, enabled = true) {
  const ref = useRef<T>(null);
  const seen = useRef(new WeakSet<Element>());
  useEffect(() => {
    const root = ref.current;
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!root || !enabled || media?.matches || !window.IntersectionObserver) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-motion-item]'));
    let observer: IntersectionObserver | undefined;
    const reveal = (item: HTMLElement) => {
      item.removeAttribute('data-motion-pending');
      seen.current.add(item);
      try { observer?.unobserve(item); } catch { /* Visibility must fail open. */ }
    };
    const revealAll = () => items.forEach(reveal);
    const focus = (event: FocusEvent) => {
      const item = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-motion-item]') : null;
      if (item && root.contains(item)) reveal(item);
    };
    try {
      observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) reveal(entry.target as HTMLElement);
      }), { threshold: 0.01 });
      for (const item of items) {
        if (seen.current.has(item) || item.getBoundingClientRect().top < window.innerHeight || item.contains(document.activeElement)) { reveal(item); continue; }
        observer.observe(item);
        item.setAttribute('data-motion-pending', '');
      }
    } catch { revealAll(); observer?.disconnect(); }
    root.addEventListener('focusin', focus);
    media?.addEventListener('change', revealAll);
    return () => { revealAll(); observer?.disconnect(); root.removeEventListener('focusin', focus); media?.removeEventListener('change', revealAll); };
  }, [revision, enabled]);
  return ref;
}
