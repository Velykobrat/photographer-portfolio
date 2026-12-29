// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://marikristel.com/home"}
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnalyticsClient, CONSENT_KEY } from '../src/analytics/ga4';
import { safePage, safeReferrer } from '../src/analytics/privacy';

type TagWindow = Window & { dataLayer?: IArguments[]; gtag?: (...args: unknown[]) => void };
const target = window as TagWindow;
const id = 'G-TESTSAFE01';
const clients: Array<() => void> = [];
const commands = () => (target.dataLayer ?? []).map(value => Array.from(value));
const events = (name?: string) => commands().filter(value => value[0] === 'event' && (!name || value[1] === name));
function create(measurementId: string | undefined = id, production = true) {
  const client = new AnalyticsClient(measurementId, production); clients.push(client.start()); client.visit('/home'); return client;
}
beforeEach(() => { localStorage.clear(); document.getElementById('mk-google-tag')?.remove(); delete target.dataLayer; delete target.gtag; });
afterEach(() => { clients.splice(0).forEach(stop => stop()); vi.restoreAllMocks(); });
it('does not load, queue, create cookies or replay interactions before explicit consent', () => {
  const client=create();client.track('contact_form_start',{language:'en'});client.scroll();client.visit('/contacts');
  expect(document.getElementById('mk-google-tag')).toBeNull();expect(target.dataLayer).toBeUndefined();expect(document.cookie).not.toContain('mk_ga');
  client.choose('granted');expect(events().map(value=>value[1])).toEqual(['page_view']);expect(events()[0][2]).toMatchObject({page_location:'https://marikristel.com/contacts'});
});
it('declines without creating a Google tag or events and persists the choice', () => {
  const client=create();client.choose('denied');client.track('generate_lead',{language:'en',shoot_type:'Portrait'});
  expect(localStorage.getItem(CONSENT_KEY)).toBe('denied');expect(target.dataLayer).toBeUndefined();expect(document.getElementById('mk-google-tag')).toBeNull();
});
it('loads one async no-referrer tag with Basic Consent defaults and only analytics granted', () => {
  const client=create();client.choose('granted');client.visit('/collections');client.choose('granted');
  expect(document.querySelectorAll('#mk-google-tag')).toHaveLength(1);const script=document.getElementById('mk-google-tag') as HTMLScriptElement;
  expect(script.async).toBe(true);expect(script.referrerPolicy).toBe('no-referrer');expect(script.src).toBe('https://www.googletagmanager.com/gtag/js?id='+id);
  expect(commands().find(value=>value[0]==='consent'&&value[1]==='default')?.[2]).toEqual({analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  for(const command of commands().filter(value=>value[0]==='consent'))expect(command[2]).toMatchObject({ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  expect(commands().findIndex(value=>value[0]==='consent'&&value[1]==='update')).toBeLessThan(commands().findIndex(value=>value[0]==='config'));
  expect(commands().find(value=>value[0]==='set')?.[1]).toMatchObject({cookie_prefix:'mk',cookie_domain:'none',cookie_path:'/'});
  expect(commands().find(value=>value[0]==='config')?.[2]).toMatchObject({send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_prefix:'mk',cookie_domain:'none'});
});
it('respects stored permission, route/language changes and StrictMode-style restarts without duplicate views', () => {
  localStorage.setItem(CONSENT_KEY,'granted');const client=create();const stop=client.start();stop();client.visit('/home');client.visit('/home','?utm_source=instagram');client.visit('/uk/home');client.visit('/contacts');client.visit('/uk/home');
  expect(events('page_view')).toHaveLength(4);expect(events('page_view')[1][2]).toMatchObject({language:'uk',page_location:'https://marikristel.com/uk/home'});
});
it('ignores intermediate redirects and normalizes unknown paths without leaking input', () => {
  const client=create();client.choose('granted');client.visit('/');client.visit('/blog');client.visit('/uk');client.visit('/uk/blog');
  expect(events('page_view')).toHaveLength(1);client.visit('/private-email@example.com','?name=Private#address');
  expect(events('page_view').at(-1)?.[2]).toMatchObject({page_location:'https://marikristel.com/404',page_title:'Page not found — MK Photography'});
  expect(JSON.stringify(commands())).not.toContain('private-email');
});
it('stops immediately, clears only owned cookies/queued data, and regrants without tag or pageview duplication', () => {
  const client=create();client.choose('granted');document.cookie='mk_ga=owned; Path=/';document.cookie='mk_ga_TESTSAFE01=owned; Path=/';document.cookie='other_cookie=keep; Path=/';
  client.choose('denied');expect(Reflect.get(window,'ga-disable-'+id)).toBe(true);expect(events()).toHaveLength(0);expect(document.cookie).not.toContain('mk_ga');expect(document.cookie).toContain('other_cookie=keep');
  client.track('gallery_open',{language:'en',category:'portrait'});expect(events()).toHaveLength(0);
  client.choose('granted');expect(Reflect.get(window,'ga-disable-'+id)).toBe(false);expect(events('page_view')).toHaveLength(0);expect(document.querySelectorAll('#mk-google-tag')).toHaveLength(1);
  client.track('gallery_open',{language:'en',category:'portrait'});expect(events('gallery_open')).toHaveLength(1);
  client.choose('denied');client.visit('/contacts');client.choose('granted');expect(events('page_view')).toHaveLength(1);
});
it('honors cross-tab changes and storage removal', () => {
  const client=create();window.dispatchEvent(new StorageEvent('storage',{key:CONSENT_KEY,newValue:'granted'}));expect(client.getConsent()).toBe('granted');
  window.dispatchEvent(new StorageEvent('storage',{key:CONSENT_KEY,newValue:'denied'}));expect(client.getConsent()).toBe('denied');expect(Reflect.get(window,'ga-disable-'+id)).toBe(true);
  window.dispatchEvent(new StorageEvent('storage',{key:null,newValue:null}));expect(client.getConsent()).toBe('pending');
});
it('fails safely when storage is unavailable, while allowing only an explicit current-tab grant', () => {
  vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('blocked');});vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('blocked');});const client=create();
  expect(client.getConsent()).toBe('pending');expect(target.dataLayer).toBeUndefined();client.choose('granted');expect(client.getConsent()).toBe('granted');
});
it.each([undefined,'','G-invalid','UA-123','<script>','G-X'])('does not activate with invalid measurement ID %s', value => {
  const client=new AnalyticsClient(value,true);clients.push(client.start());client.visit('/home');client.choose('granted');expect(document.getElementById('mk-google-tag')).toBeNull();expect(target.dataLayer).toBeUndefined();
});
it('never activates a development build even on the production hostname', () => {const client=create(id,false);client.choose('granted');expect(document.getElementById('mk-google-tag')).toBeNull();});
it('emits scroll once per view, not on route creation or renewed consent', () => {
  const client=create();client.choose('granted');expect(events('scroll')).toHaveLength(0);client.scroll();client.scroll();expect(events('scroll')).toHaveLength(1);
  client.visit('/collections');client.scroll();expect(events('scroll')).toHaveLength(2);
});
it.each([
 ['portfolio_filter',{category:'fashion',language:'uk'}],['gallery_open',{category:'portrait',language:'en'}],['contact_cta_click',{source_section:'home',language:'en'}],
 ['contact_form_start',{language:'uk'}],['contact_channel_click',{channel:'instagram',language:'en'}],['generate_lead',{language:'uk',shoot_type:'Commercial'}],
] as const)('accepts only approved parameters for %s and drops extra personal fields', (name, params) => {
  const client=create();client.choose('granted');client.track(name,{...params,name:'Private Name',email:'private@example.com',message:'Private inquiry'} as never);
  expect(events(name)).toHaveLength(1);expect(JSON.stringify(events(name))).not.toMatch(/Private|private@example/);
});
it('rejects invalid enums and unknown event names at runtime', () => {
  const client=create();client.choose('granted');client.track('generate_lead',{language:'en',shoot_type:'Private'} as never);client.track('contact_channel_click',{language:'en',channel:'private@example.com'} as never);client.track('unapproved' as never,{language:'en'} as never);expect(events()).toHaveLength(1);
});
it('isolates gtag errors from all callers', () => {
  const client=create();client.choose('granted');target.gtag=()=>{throw Error('blocked');};expect(()=>client.track('generate_lead',{language:'en',shoot_type:'Portrait'})).not.toThrow();expect(()=>client.choose('denied')).not.toThrow();
});
it('keeps only registered UTM slugs, strips personal query/hash/duplicates and controls referrers', () => {
  expect(safePage('/contacts','?utm_source=instagram&utm_medium=social&utm_campaign=portrait-kyiv&utm_content=bio&email=private@example.com#secret').page_location).toBe('https://marikristel.com/contacts?utm_source=instagram&utm_medium=social&utm_campaign=portrait-kyiv&utm_content=bio');
  // A hash is supplied separately by browsers; arbitrary strings never become an allowlisted slug.
  expect(safePage('/home','?utm_source=private@example.com&utm_medium=phone123&utm_campaign=alice&utm_content=call-me&utm_source=instagram').page_location).toBe('https://marikristel.com/home');
  expect(safeReferrer('https://www.google.com/search?q=private@example.com#secret')).toBe('https://www.google.com/');expect(safeReferrer('https://unknown.example/private')).toBe('');
  expect(safeReferrer('https://marikristel.com/contacts?email=private@example.com')).toBe('https://marikristel.com/contacts');expect(safeReferrer('https://marikristel.com/private')).toBe('');
});
it('retains safe initial attribution in memory without persisting a marketing profile', () => {
  const client=new AnalyticsClient(id,true);clients.push(client.start());client.visit('/home','?utm_source=instagram&utm_medium=social&utm_campaign=portrait-kyiv&utm_content=bio');client.visit('/contacts');client.choose('granted');
  expect(commands().find(value=>value[0]==='config')?.[2]).toMatchObject({campaign_source:'instagram',campaign_medium:'social',campaign_name:'portrait-kyiv',campaign_content:'bio'});
  expect(Object.keys(localStorage)).toEqual([CONSENT_KEY]);
});

it('preserves root-redirect attribution without an intermediate redirect pageview', () => {
  const client = new AnalyticsClient(id, true); clients.push(client.start());
  client.visit('/', '?utm_source=instagram&utm_medium=social&utm_campaign=portfolio'); client.visit('/home'); client.choose('granted');
  expect(events('page_view')).toHaveLength(1);
  expect(commands().find(value=>value[0]==='config')?.[2]).toMatchObject({campaign_source:'instagram',campaign_name:'portfolio'});
});
it('does not fail when cookie access itself is denied', () => {
  vi.spyOn(document,'cookie','get').mockImplementation(()=>{throw Error('cookies blocked');});
  expect(()=>create().choose('denied')).not.toThrow();
});
