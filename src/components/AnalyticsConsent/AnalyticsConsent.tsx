import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { analytics, PREFERENCES_EVENT } from '../../analytics/ga4';
import { useLanguage } from '../../localization';
import styles from './AnalyticsConsent.module.css';

export default function AnalyticsConsent() {
  const { t } = useLanguage(); const location = useLocation();
  const consent = useSyncExternalStore(analytics.subscribe, analytics.getConsent, () => 'pending' as const);
  const [ready, setReady] = useState(false); const [opened, setOpened] = useState(false);
  const [about, setAbout] = useState(false); const [viewer, setViewer] = useState(false);
  const banner = useRef<HTMLElement>(null); const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stop = analytics.start(); let alive = true;
    queueMicrotask(() => { if (alive) setReady(true); });
    const open = () => { setOpened(true); setAbout(false); };
    window.addEventListener(PREFERENCES_EVENT, open);
    const updateViewer = () => setViewer(!!document.querySelector('[role="dialog"][aria-modal="true"]'));
    const observer = new MutationObserver(updateViewer); observer.observe(document.body, { childList: true }); updateViewer();
    return () => { alive = false; stop(); observer.disconnect(); window.removeEventListener(PREFERENCES_EVENT, open); };
  }, []);
  useEffect(() => { analytics.visit(location.pathname, location.search); }, [location.pathname, location.search]);
  useEffect(() => {
    if (consent !== 'granted') return;
    let intentUntil = 0; let previousY = window.scrollY;
    const intent = () => { if (!document.getElementById('root')?.inert) intentUntil = Date.now() + 2000; };
    const scrollbar = (event: PointerEvent) => { if (event.clientX >= document.documentElement.clientWidth) intent(); };
    const keys = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key) && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) intent();
    };
    const scroll = () => {
      const moved = window.scrollY !== previousY; previousY = window.scrollY;
      if (!moved || Date.now() > intentUntil) return;
      if (document.getElementById('root')?.inert || document.querySelector('[aria-modal="true"]') || window.scrollY <= 0) return;
      const height = document.documentElement.scrollHeight;
      if (height > window.innerHeight && (window.scrollY + window.innerHeight) / height >= 0.9) analytics.scroll();
    };
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('wheel', intent, { passive: true });
    window.addEventListener('touchmove', intent, { passive: true });
    window.addEventListener('keydown', keys);
    window.addEventListener('pointerdown', scrollbar, { passive: true });
    return () => {
      window.removeEventListener('scroll', scroll); window.removeEventListener('wheel', intent);
      window.removeEventListener('touchmove', intent); window.removeEventListener('keydown', keys); window.removeEventListener('pointerdown', scrollbar);
    };
  }, [location.pathname, consent]);
  const visible = ready && !viewer && (consent === 'pending' || opened);
  useEffect(() => {
    const element = banner.current; const container = slot.current;
    if (!element || !container || !visible) return;
    const resize = () => {
      const height = element.getBoundingClientRect().height + 'px';
      container.style.setProperty('--consent-height', height);
      document.documentElement.style.setProperty('--analytics-consent-space', window.innerWidth <= 600 ? height : '0px');
    };
    const keepFocusVisible = (event: FocusEvent) => {
      if (window.innerWidth > 600 || !(event.target instanceof HTMLElement) || element.contains(event.target)) return;
      const control = event.target.getBoundingClientRect(); const panel = element.getBoundingClientRect();
      if (control.bottom > panel.top && control.top < panel.bottom) window.scrollBy({ top: control.bottom - panel.top + 16, behavior: 'instant' });
    };
    document.addEventListener('focusin', keepFocusVisible);
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : undefined;
    observer?.observe(element); window.addEventListener('resize', resize);
    return () => { observer?.disconnect(); window.removeEventListener('resize', resize); document.removeEventListener('focusin', keepFocusVisible); document.documentElement.style.removeProperty('--analytics-consent-space'); };
  }, [visible, about]);
  if (!visible) return null;
  const choose = (value: 'granted' | 'denied') => { analytics.choose(value); setOpened(false); setAbout(false); };
  return <div ref={slot} className={styles.slot}>
    <section ref={banner} data-analytics-consent className={styles.banner} aria-labelledby="analytics-preferences-title">
      <div className={styles.heading}><h2 id="analytics-preferences-title">{t('Analytics preferences')}</h2>
        {consent !== 'pending' && <button type="button" className={styles.close} onClick={() => setOpened(false)} aria-label={t('Close analytics preferences')}>×</button>}
      </div>
      <p>{t('We use Google Analytics to improve this website. You can allow analytics or continue without it.')}</p>
      <div className={styles.actions}>
        <button type="button" onClick={() => choose('denied')} aria-pressed={consent === 'denied'}>{t('Decline')}</button>
        <button type="button" onClick={() => choose('granted')} aria-pressed={consent === 'granted'}>{t('Allow')}</button>
      </div>
      <button type="button" className={styles.about} aria-expanded={about} aria-controls="analytics-information" onClick={() => setAbout(value => !value)}>{t('About analytics')}</button>
      {about && <div id="analytics-information" className={styles.information}>
        <p>{t('With your permission, Google Analytics measures traffic sources, public pages, device and session information, and confirmed shoot requests. We do not send contact form values to analytics.')}</p>
        <p>{t('Google Analytics uses first-party cookies only after you allow it.')}</p>
        <p>{t('Vercel Web Analytics remains active independently of your Google Analytics choice and measures website visits without cookies.')}</p>
        <p>{t('You can decline Google Analytics or withdraw permission at any time using Analytics preferences in the footer or on Home. Your shoot inquiry and permission to contact you are separate.')}</p>
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{t('Google privacy information')}</a>
        <a href="https://vercel.com/docs/analytics/privacy-policy" target="_blank" rel="noopener noreferrer">{t('Vercel analytics privacy')}</a>
      </div>}
    </section>
  </div>;
}
