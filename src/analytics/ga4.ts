import { shootTypes } from '../../shared/contact';
import { redirectPaths, safePage, safeReferrer } from './privacy';

export type Consent = 'pending' | 'granted' | 'denied';
export const CONSENT_KEY = 'mk-analytics-consent-v1';
export const PREFERENCES_EVENT = 'mk-open-analytics-preferences';
type Language = 'en' | 'uk';
type Category = 'all' | 'portrait' | 'fashion' | 'personal' | 'commercial';
export type Events = {
  portfolio_filter: { category: Category; language: Language };
  gallery_open: { category: Exclude<Category, 'all'>; language: Language };
  contact_cta_click: { source_section: 'home' | 'series'; language: Language };
  contact_form_start: { language: Language };
  contact_channel_click: { channel: 'instagram' | 'telegram' | 'viber' | 'email'; language: Language };
  generate_lead: { language: Language; shoot_type: typeof shootTypes[number] };
};
type TagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
const advertisingDenied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
const defaults = { analytics_storage: 'denied', ...advertisingDenied };
const validId = (value: unknown): value is string => typeof value === 'string' && /^G-[A-Z0-9]{10}$/.test(value);
function eventParameters(name: keyof Events, input: unknown): Record<string, string> | null {
  if (!input || typeof input !== 'object') return null;
  const params = input as Record<string, unknown>;
  if (params.language !== 'en' && params.language !== 'uk') return null;
  const clean: Record<string, string> = { language: params.language };
  const rules: Record<keyof Events, [string, readonly string[]] | null> = {
    portfolio_filter: ['category', ['all', 'portrait', 'fashion', 'personal', 'commercial']],
    gallery_open: ['category', ['portrait', 'fashion', 'personal', 'commercial']],
    contact_cta_click: ['source_section', ['home', 'series']], contact_form_start: null,
    contact_channel_click: ['channel', ['instagram', 'telegram', 'viber', 'email']], generate_lead: ['shoot_type', shootTypes],
  };
  if (!Object.prototype.hasOwnProperty.call(rules, name)) return null;
  const rule = rules[name];
  if (rule) { const value = params[rule[0]]; if (typeof value !== 'string' || !rule[1].includes(value)) return null; clean[rule[0]] = value; }
  return clean;
}

export class AnalyticsClient {
  private consent: Consent = 'pending';
  private listeners = new Set<() => void>();
  private initialized = false;
  private loaded = false;
  private failed = false;
  private rawPath: string | undefined;
  private page: ReturnType<typeof safePage> | undefined;
  private landing: ReturnType<typeof safePage> | undefined;
  private referrer = '';
  private previousLocation = '';
  private serial = 0;
  private sentSerial = -1;
  private scrolledSerial = -1;
  constructor(private id: string | undefined, private production: boolean) {}
  getConsent = (): Consent => this.consent;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private active() { return typeof window !== 'undefined' && this.production && window.location.hostname === 'marikristel.com' && validId(this.id); }
  private command(...args: unknown[]) { try { (window as TagWindow).gtag?.(...args); } catch { /* Analytics cannot affect the application. */ } }
  private disable(disabled: boolean) { if (typeof window !== 'undefined' && validId(this.id)) Reflect.set(window, 'ga-disable-' + this.id, disabled); }
  start() {
    if (typeof window === 'undefined') return () => {};
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(CONSENT_KEY); } catch { /* No implicit permission. */ }
    this.apply(stored === 'granted' || stored === 'denied' ? stored : 'pending');
    const storage = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY || event.key === null) this.apply(event.newValue === 'granted' || event.newValue === 'denied' ? event.newValue : 'pending');
    };
    window.addEventListener('storage', storage);
    return () => window.removeEventListener('storage', storage);
  }
  choose(consent: Exclude<Consent, 'pending'>) {
    if (typeof window === 'undefined') return;
    try { window.localStorage.setItem(CONSENT_KEY, consent); } catch { /* Current-tab explicit choice only; never auto-grant on reload. */ }
    this.apply(consent);
  }
  private clearCookies() {
    if (typeof document === 'undefined') return;
    // This integration uses its own prefix and host-only cookies, never unrelated cookies.
    try {
    for (const item of document.cookie.split(';')) {
      const name = item.split('=')[0].trim();
      if (!/^mk_ga(?:_[A-Z0-9]+)?$/.test(name)) continue;
      for (const domain of ['', '; Domain=marikristel.com', '; Domain=.marikristel.com']) {
        document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax' + domain;
      }
    }
    } catch { /* Cookie/storage denial must never affect the site. */ }
  }
  private apply(consent: Consent) {
    const changed = consent !== this.consent;
    this.consent = consent;
    if (consent !== 'granted') {
      this.disable(true);
      if (this.initialized) {
        // Remove commands not yet processed if consent is withdrawn while the async tag loads.
        const layer = (window as TagWindow).dataLayer;
        if (Array.isArray(layer) && !this.loaded) {
          const keep = layer.filter(item => {
            const command = Array.from(item as ArrayLike<unknown>);
            return command[0] !== 'event' && !(command[0] === 'consent' && command[1] === 'update');
          });
          layer.splice(0, layer.length, ...keep);
        }
        this.command('consent', 'update', defaults);
      }
      this.clearCookies();
    } else if (changed) { if (this.sentSerial === this.serial) this.load(); else this.flushView(); }
    if (changed) this.listeners.forEach(listener => listener());
  }
  visit(path: string, search = '') {
    if (redirectPaths.has(path)) {
      if (!this.landing) {
        const target = path.startsWith('/uk') ? (path.includes('blog') ? '/uk/journal' : '/uk/home') : (path.includes('blog') ? '/journal' : '/home');
        this.landing = safePage(target, search); this.referrer = safeReferrer(document.referrer);
      }
      return;
    }
    if (this.rawPath === path) return;
    if (this.page && this.sentSerial === this.serial) this.previousLocation = this.page.page_location.split('?')[0];
    this.rawPath = path; this.page = safePage(path, search); this.serial++;
    if (!this.landing) { this.landing = this.page; this.referrer = safeReferrer(document.referrer); }
    this.flushView();
  }
  private context() {
    return this.page ? { page_location: this.page.page_location, page_title: this.page.page_title,
      page_referrer: this.previousLocation || this.referrer } : {};
  }
  private load() {
    if (!this.active() || this.consent !== 'granted' || !this.page || this.failed) return false;
    this.disable(false);
    if (this.initialized) { this.command('consent', 'update', { analytics_storage: 'granted', ...advertisingDenied }); return true; }
    try {
      const target = window as TagWindow;
      target.dataLayer = [];
      target.gtag = function () {
        // Google's dataLayer API expects an Arguments object, not a plain array.
        // eslint-disable-next-line prefer-rest-params
        target.dataLayer?.push(arguments);
      };
      this.command('consent', 'default', defaults);
      this.command('set', { ...this.context(), cookie_prefix: 'mk', cookie_domain: 'none', cookie_path: '/', send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, ads_data_redaction: true, url_passthrough: false });
      this.command('consent', 'update', { analytics_storage: 'granted', ...advertisingDenied });
      this.command('js', new Date());
      const campaign = this.landing?.campaign ?? {};
      this.command('config', this.id, { ...this.context(), send_page_view: false,
        allow_google_signals: false, allow_ad_personalization_signals: false, cookie_prefix: 'mk', cookie_domain: 'none', cookie_path: '/',
        campaign_source: campaign.utm_source, campaign_medium: campaign.utm_medium, campaign_name: campaign.utm_campaign, campaign_content: campaign.utm_content });
      if (!document.getElementById('mk-google-tag')) {
        const script = document.createElement('script'); script.id = 'mk-google-tag'; script.async = true; script.referrerPolicy = 'no-referrer';
        script.addEventListener('load', () => { this.loaded = true; }, { once: true });
        script.addEventListener('error', () => { this.failed = true; }, { once: true });
        script.src = 'https://www.googletagmanager.com/gtag/js?id=' + this.id;
        document.head.appendChild(script);
      }
      this.initialized = true;
      return true;
    } catch { this.disable(true); return false; }
  }
  private flushView() {
    if (this.consent !== 'granted' || !this.active() || !this.page || this.sentSerial === this.serial || !this.load()) return;
    this.sentSerial = this.serial;
    this.command('set', this.context());
    this.command('event', 'page_view', { send_to: this.id, ...this.context(), language: this.page.language });
  }
  track<Name extends keyof Events>(name: Name, params: Events[Name]) {
    try {
      if (this.consent !== 'granted' || !this.active() || !this.initialized || this.failed) return;
      const clean = eventParameters(name, params); if (!clean) return;
      this.command('event', name, { send_to: this.id, ...this.context(), ...clean });
    } catch { /* Drop analytics failures, never form or navigation results. */ }
  }
  scroll() {
    if (this.consent !== 'granted' || !this.active() || !this.page || !this.initialized || this.failed || this.scrolledSerial === this.serial) return;
    this.scrolledSerial = this.serial;
    this.command('event', 'scroll', { send_to: this.id, ...this.context(), language: this.page.language, percent_scrolled: 90 });
  }
}
export const analytics = new AnalyticsClient(import.meta.env.VITE_GA_MEASUREMENT_ID, import.meta.env.PROD);
export const openAnalyticsPreferences = () => window.dispatchEvent(new Event(PREFERENCES_EVENT));
