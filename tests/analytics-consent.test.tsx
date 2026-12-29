// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Link } from 'react-router-dom';
import AnalyticsConsent from '../src/components/AnalyticsConsent/AnalyticsConsent';
import { AppContent } from '../src/App';
import { AnalyticsClient, CONSENT_KEY, openAnalyticsPreferences } from '../src/analytics/ga4';

afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals();});
it.each(['localhost','127.0.0.1','preview.vercel.app','photographer-portfolio-chi.vercel.app','www.marikristel.com'])('never activates on %s even with a production build and permission', hostname=>{
  const store=window.localStorage;vi.stubGlobal('window',{location:{hostname},localStorage:store});const client=new AnalyticsClient('G-TESTSAFE01',true);client.visit('/home');client.choose('granted');expect(document.getElementById('mk-google-tag')).toBeNull();
});
it('shows pending choices equally, declines without a script and does not repeat a saved choice', async()=>{
  const view=render(<MemoryRouter><AnalyticsConsent /></MemoryRouter>);await screen.findByRole('heading',{name:'Analytics preferences'});
  expect(screen.getByRole('button',{name:'Decline'}).getAttribute('type')).toBe('button');expect(screen.getByRole('button',{name:'Allow'}).getAttribute('type')).toBe('button');expect(document.getElementById('mk-google-tag')).toBeNull();
  await userEvent.setup().click(screen.getByRole('button',{name:'Decline'}));expect(localStorage.getItem(CONSENT_KEY)).toBe('denied');expect(screen.queryByRole('heading')).toBeNull();view.unmount();
  render(<MemoryRouter><AnalyticsConsent /></MemoryRouter>);await waitFor(()=>expect(screen.queryByRole('heading')).toBeNull());expect(document.getElementById('mk-google-tag')).toBeNull();
});
it('preserves choice across language changes and exposes bilingual analytics information', async()=>{
  render(<MemoryRouter initialEntries={['/contacts']}><Link to='/uk/contacts'>UA</Link><AnalyticsConsent /></MemoryRouter>);await screen.findByRole('heading',{name:'Analytics preferences'});
  await userEvent.setup().click(screen.getByRole('button',{name:'About analytics'}));expect(screen.getByText(/Vercel Web Analytics remains active/)).toBeTruthy();expect(screen.getAllByRole('link').filter(link=>link.getAttribute('target')==='_blank')).toHaveLength(2);
  await userEvent.setup().click(screen.getByRole('link',{name:'UA'}));expect(screen.getByRole('heading',{name:'Налаштування аналітики'})).toBeTruthy();expect(screen.getByRole('button',{name:'Дозволити'})).toBeTruthy();
  await userEvent.setup().click(screen.getByRole('button',{name:'Відхилити'}));expect(localStorage.getItem(CONSENT_KEY)).toBe('denied');
});
it('reopens preferences without replacing inquiry consent or clearing entered form values', async()=>{
  vi.spyOn(window,'scrollTo').mockImplementation(()=>{});render(<MemoryRouter initialEntries={['/contacts']}><AppContent /></MemoryRouter>);await screen.findByRole('heading',{name:'Analytics preferences'});
  await userEvent.setup().type(screen.getByLabelText('Your name',{exact:false}),'Private inquiry');await userEvent.setup().click(screen.getByRole('button',{name:'Decline'}));
  await userEvent.setup().click(screen.getByRole('button',{name:'Analytics preferences'}));await userEvent.setup().click(screen.getByRole('button',{name:'Allow'}));
  expect((screen.getByLabelText('Your name',{exact:false}) as HTMLInputElement).value).toBe('Private inquiry');expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  act(()=>openAnalyticsPreferences());await screen.findByRole('heading',{name:'Analytics preferences'});await userEvent.setup().click(screen.getByRole('button',{name:'Decline'}));expect((screen.getByLabelText('Your name',{exact:false}) as HTMLInputElement).value).toBe('Private inquiry');
});
it('hides pending consent while fullscreen viewing and restores it after closing', async()=>{
  vi.spyOn(window,'scrollTo').mockImplementation(()=>{});vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({resources:[{public_id:'one'}]})));
  render(<MemoryRouter initialEntries={['/collections/inlight']}><AppContent /></MemoryRouter>);await screen.findByRole('heading',{name:'Analytics preferences'});
  fireEvent.click(await screen.findByRole('button',{name:'Open Inlight — photo 1'}));await screen.findByRole('dialog');await waitFor(()=>expect(screen.queryByRole('heading',{name:'Analytics preferences'})).toBeNull());
  fireEvent.keyDown(document,{key:'Escape'});await screen.findByRole('heading',{name:'Analytics preferences'});
});
it('keeps pending as the safe state when consent storage is blocked', async()=>{
  vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('blocked');});render(<MemoryRouter><AnalyticsConsent /></MemoryRouter>);await screen.findByRole('heading',{name:'Analytics preferences'});expect(document.getElementById('mk-google-tag')).toBeNull();
});
