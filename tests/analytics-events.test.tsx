// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ContactForm from '../src/components/ContactForm/ContactForm';
import Home from '../src/pages/Home/Home';
import Contacts from '../src/pages/Contacts/Contacts';
import Collections from '../src/pages/Collections/Collections';
import Series from '../src/pages/Series/Series';
import { analytics } from '../src/analytics/ga4';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
function track() { return vi.spyOn(analytics,'track').mockImplementation(()=>{}); }
function form() {
  const view=render(<MemoryRouter initialEntries={['/contacts']}><ContactForm /></MemoryRouter>);
  fireEvent.change(document.getElementById('name')!,{target:{value:'Private Name'}});
  fireEvent.change(document.getElementById('contact')!,{target:{value:'private@example.com'}});
  fireEvent.click(screen.getByRole('button',{name:'Portrait',exact:true}));fireEvent.click(screen.getByRole('checkbox'));
  return view;
}
it('starts an attempt only on the first control gesture, not mount, automatic values or rerenders', () => {
  const spy=track();const view=form();expect(spy).not.toHaveBeenCalled();
  fireEvent.pointerDown(document.getElementById('name')!);fireEvent.keyDown(document.getElementById('contact')!,{key:'a'});fireEvent.pointerDown(screen.getByRole('checkbox'));
  expect(spy.mock.calls.filter(call=>call[0]==='contact_form_start')).toHaveLength(1);
  view.rerender(<MemoryRouter><ContactForm /></MemoryRouter>);expect(spy).toHaveBeenCalledOnce();expect(JSON.stringify(spy.mock.calls)).not.toMatch(/Private Name|private@example/);
});
it('tracks exactly one confirmed success, never replaying success on rerender, and resets the next attempt', async () => {
  const spy=track();vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({success:true})));const view=form();
  fireEvent.submit(document.querySelector('form')!);await screen.findByText('Thank you. Your request has been sent.');
  expect(spy.mock.calls.filter(call=>call[0]==='generate_lead')).toEqual([['generate_lead',{language:'en',shoot_type:'Portrait'}]]);
  view.rerender(<MemoryRouter><ContactForm /></MemoryRouter>);expect(spy.mock.calls.filter(call=>call[0]==='generate_lead')).toHaveLength(1);
  fireEvent.pointerDown(document.getElementById('name')!);expect(spy.mock.calls.filter(call=>call[0]==='contact_form_start')).toHaveLength(1);
});
it.each([{status:200,body:{success:false}},{status:502,body:{success:true}},{status:429,body:{error:'Too many requests.'}},{status:200,body:{}}])('does not convert unconfirmed responses: %j', async ({status,body}) => {
  const spy=track();vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json(body,{status})));form();fireEvent.submit(document.querySelector('form')!);
  await waitFor(()=>expect(document.querySelector('form')!.getAttribute('aria-busy')).toBe('false'));
  expect(spy.mock.calls.filter(call=>call[0]==='generate_lead')).toHaveLength(0);expect((document.getElementById('name') as HTMLInputElement).value).toBe('Private Name');
});
it('does not convert network failures or honeypot success', async () => {
  const spy=track();vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('Network')));const view=form();fireEvent.submit(document.querySelector('form')!);await screen.findByText('Your request could not be sent. Please check your connection or contact me directly.');
  expect(spy.mock.calls.filter(call=>call[0]==='generate_lead')).toHaveLength(0);view.unmount();
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({success:true})));form();fireEvent.change(document.getElementById('website')!,{target:{value:'bot'}});fireEvent.submit(document.querySelector('form')!);await screen.findByText('Thank you. Your request has been sent.');
  expect(spy.mock.calls.filter(call=>call[0]==='generate_lead')).toHaveLength(0);
});
it('does not convert validation errors or timeouts', async () => {
  const spy=track();vi.stubGlobal('fetch',vi.fn());const view=render(<MemoryRouter><ContactForm /></MemoryRouter>);fireEvent.submit(document.querySelector('form')!);expect(spy).not.toHaveBeenCalled();view.unmount();
  form();vi.useFakeTimers();vi.stubGlobal('fetch',vi.fn((_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))))));
  fireEvent.submit(document.querySelector('form')!);await act(async()=>{vi.advanceTimersByTime(15000);});expect(spy.mock.calls.filter(call=>call[0]==='generate_lead')).toHaveLength(0);
});
it('never turns an analytics exception into a failed delivered inquiry', async () => {
  vi.spyOn(analytics,'track').mockImplementation(name=>{if(name==='generate_lead')throw Error('analytics blocked');});vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({success:true})));form();fireEvent.submit(document.querySelector('form')!);
  await screen.findByText('Thank you. Your request has been sent.');expect((document.getElementById('name') as HTMLInputElement).value).toBe('');
});
it.each(['','/uk'])('tracks only real portfolio category changes on %s', async prefix => {
  const spy=track();render(<MemoryRouter initialEntries={[prefix+'/collections']}><Collections /></MemoryRouter>);const buttons=screen.getAllByRole('button');
  expect(spy).not.toHaveBeenCalled();fireEvent.click(buttons[0]);fireEvent.click(buttons[1]);fireEvent.click(buttons[1]);fireEvent.click(buttons[0]);
  expect(spy.mock.calls).toEqual([['portfolio_filter',{category:'portrait',language:prefix?'uk':'en'}],['portfolio_filter',{category:'all',language:prefix?'uk':'en'}]]);
});
it('tracks Home CTA without delaying its localized navigation', async () => {
  const spy=track();render(<MemoryRouter initialEntries={['/uk/home']}><Routes><Route path='/uk/home' element={<Home />} /><Route path='/uk/contacts' element={<h1>Contact target</h1>} /></Routes></MemoryRouter>);
  await userEvent.setup().click(screen.getByRole('link',{name:'Замовити зйомку'}));expect(screen.getByRole('heading',{name:'Contact target'})).toBeTruthy();expect(spy).toHaveBeenCalledWith('contact_cta_click',{source_section:'home',language:'uk'});
});
it('tracks each contact channel with an enum only, including Instagram QR', () => {
  const spy=track();render(<MemoryRouter initialEntries={['/uk/contacts']}><Contacts /></MemoryRouter>);
  for(const link of document.querySelectorAll('a')){link.addEventListener('click',event=>event.preventDefault());fireEvent.click(link);}
  expect(spy.mock.calls.filter(call=>call[0]==='contact_channel_click').map(call=>call[1])).toEqual(['instagram','telegram','viber','instagram','email'].map(channel=>({channel,language:'uk'})));
  expect(JSON.stringify(spy.mock.calls)).not.toMatch(/href|mailto|mary_kristel|380631|zongomargaret/);
});
it('tracks gallery opening once, not next/previous, and keeps the Series CTA', async () => {
  const spy=track();vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({resources:[{public_id:'one'},{public_id:'two'}]})));
  render(<MemoryRouter initialEntries={['/collections/inlight']}><Routes><Route path='/collections/:slug' element={<Series />} /></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Open Inlight — photo 1'}));fireEvent.click(screen.getByRole('button',{name:'Next image'}));fireEvent.click(screen.getByRole('button',{name:'Previous image'}));
  expect(spy.mock.calls.filter(call=>call[0]==='gallery_open')).toEqual([['gallery_open',{category:'fashion',language:'en'}]]);
  fireEvent.keyDown(document,{key:'Escape'});await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  const cta=screen.getByRole('link',{name:'Discuss the shoot →'});cta.addEventListener('click',event=>event.preventDefault());fireEvent.click(cta);expect(spy).toHaveBeenCalledWith('contact_cta_click',{source_section:'series',language:'en'});
});
