// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ContactForm from "../src/components/ContactForm/ContactForm";
import { MemoryRouter } from 'react-router-dom';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([
  { path: '/contacts', labels: ['Portrait', 'Fashion', 'Personal', 'Commercial', 'Other'] },
  { path: '/uk/contacts', labels: ['Портретна', 'Мода', 'Особиста', 'Комерційна', 'Інша'] },
])('keeps clean fields and the supported shoot type order on $path', async ({ path, labels }) => {
  render(<MemoryRouter initialEntries={[path]}><ContactForm /></MemoryRouter>);
  const name = document.getElementById('name') as HTMLInputElement;
  expect(name.value).toBe('');
  expect(name.hasAttribute('placeholder')).toBe(false);
  expect(name.name).toBe('name');
  expect(name.autocomplete).toBe('name');
  expect(name.required).toBe(true);
  const contact = document.getElementById('contact') as HTMLInputElement;
  expect(contact.value).toBe('');
  expect(contact.required).toBe(true);
  expect(contact.name).toBe('contact');
  expect(screen.getByLabelText(path.startsWith('/uk') ? 'Як з вами зв’язатися?' : 'How can I contact you?', { exact: false })).toBe(contact);
  expect(contact.closest('form')!.querySelectorAll('[placeholder]')).toHaveLength(0);
  expect(contact.parentElement!.querySelectorAll('p')).toHaveLength(0);
  expect((document.getElementById('location') as HTMLInputElement).value).toBe('');
  expect((document.getElementById('message') as HTMLTextAreaElement).value).toBe('');
  expect(screen.getAllByRole('button').filter(button => button.hasAttribute('aria-pressed')).map(button => button.textContent?.trim())).toEqual(labels);
  await userEvent.setup().click(screen.getByRole('button', { name: path.startsWith('/uk') ? '+ Додати деталі зйомки' : '+ Add shoot details' }));
  expect(screen.getByText(path.startsWith('/uk') ? 'Оберіть дату' : 'Choose a date')).toBeTruthy();
});

it.each([
  { path: '/contacts', label: 'Portrait', value: 'Portrait', submit: 'Discuss the shoot →' },
  { path: '/contacts', label: 'Fashion', value: 'Fashion', submit: 'Discuss the shoot →' },
  { path: '/contacts', label: 'Personal', value: 'Personal', submit: 'Discuss the shoot →' },
  { path: '/contacts', label: 'Commercial', value: 'Commercial', submit: 'Discuss the shoot →' },
  { path: '/contacts', label: 'Other', value: 'Other', submit: 'Discuss the shoot →' },
  { path: '/uk/contacts', label: 'Портретна', value: 'Portrait', submit: 'Обговорити зйомку →' },
  { path: '/uk/contacts', label: 'Мода', value: 'Fashion', submit: 'Обговорити зйомку →' },
  { path: '/uk/contacts', label: 'Особиста', value: 'Personal', submit: 'Обговорити зйомку →' },
  { path: '/uk/contacts', label: 'Комерційна', value: 'Commercial', submit: 'Обговорити зйомку →' },
  { path: '/uk/contacts', label: 'Інша', value: 'Other', submit: 'Обговорити зйомку →' },
])('submits $label as $value on $path', async ({ path, label, value, submit }) => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ success: true }));
  vi.stubGlobal('fetch', fetch);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={[path]}><ContactForm /></MemoryRouter>);
  await user.type(document.getElementById('name')!, 'Alex');
  await user.type(document.getElementById('contact')!, '@alex');
  const option = screen.getByRole('button', { name: label, exact: true });
  await user.click(option);
  expect(option.getAttribute('aria-pressed')).toBe('true');
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: submit }));
  expect(fetch).toHaveBeenCalledOnce();
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    name: 'Alex', contact: '@alex', shootType: value, preferredDate: '',
    location: '', message: '', consent: true, website: '',
  });
});
async function fillForm() {
  const user = userEvent.setup();
  render(<MemoryRouter><ContactForm /></MemoryRouter>);
  await user.type(screen.getByLabelText("Your name", { exact: false }), "Alex");
  await user.type(
    screen.getByLabelText("How can I contact you?", { exact: false }),
    "@alex",
  );
  await user.click(
    screen.getByRole("button", { name: "Portrait", exact: true }),
  );
  await user.click(
    screen.getByRole("checkbox", {
      name: "You may contact me about this request.",
    }),
  );
  return user;
}

it("preserves the inquiry when delivery fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { error: "Please contact me directly." },
          { status: 502 },
        ),
      ),
  );
  const user = await fillForm();
  await user.click(screen.getByRole("button", { name: "Discuss the shoot →" }));
  await screen.findByText("Please contact me directly.");
  expect(
    (screen.getByLabelText("Your name", { exact: false }) as HTMLInputElement)
      .value,
  ).toBe("Alex");
});

it("does not show success for an unexpected HTTP 200 response", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("<html>fallback</html>")),
  );
  const user = await fillForm();
  await user.click(screen.getByRole("button", { name: "Discuss the shoot →" }));
  await screen.findByText(
    "We could not confirm your request. Please contact me directly.",
  );
  expect(
    (screen.getByLabelText("Your name", { exact: false }) as HTMLInputElement)
      .value,
  ).toBe("Alex");
});

it("prevents duplicate submissions while delivery is in progress, then resets on confirmed success", async () => {
  let finish!: (response: Response) => void;
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const user = await fillForm();
  const form = screen
    .getByRole("button", { name: "Discuss the shoot →" })
    .closest("form")!;
  await user.click(screen.getByRole("button", { name: "Discuss the shoot →" }));
  fireEvent.submit(form);
  expect(fetch).toHaveBeenCalledOnce();
  expect(
    (screen.getByRole("button", { name: "Sending..." }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  finish(Response.json({ success: true }));
  await screen.findByText("Thank you. Your request has been sent.");
  expect(
    (screen.getByLabelText("Your name", { exact: false }) as HTMLInputElement)
      .value,
  ).toBe("");
});

it("submits the essential fields with empty optional values while details stay collapsed", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ success: true }));
  vi.stubGlobal('fetch', fetch);
  const user = await fillForm();
  const toggle = screen.getByRole('button', { name: '+ Add shoot details' });
  expect(toggle.getAttribute('type')).toBe('button');
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(document.getElementById(toggle.getAttribute('aria-controls')!)?.hidden).toBe(true);
  expect(screen.queryByRole('textbox', { name: 'Location' })).toBeNull();
  expect(screen.queryByRole('textbox', { name: 'Any preferences?' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Preferred date' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Discuss the shoot →' }));
  await screen.findByText('Thank you. Your request has been sent.');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    name: 'Alex', contact: '@alex', shootType: 'Portrait', preferredDate: '',
    location: '', message: '', consent: true, website: '',
  });
});

it("preserves optional values and calendar selection through collapse, errors and retry", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ error: 'Please contact me directly.' }, { status: 502 }))
    .mockResolvedValueOnce(Response.json({ success: true }));
  vi.stubGlobal('fetch', fetch);
  const user = await fillForm();
  const toggle = screen.getByRole('button', { name: '+ Add shoot details' });
  toggle.focus();
  await user.keyboard('{Enter}');
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  await user.type(screen.getByRole('textbox', { name: 'Location' }), 'Kyiv studio');
  await user.type(screen.getByRole('textbox', { name: 'Any preferences?' }), 'Soft light');
  await user.click(screen.getByRole('button', { name: 'Preferred date' }));
  const day = document.querySelector<HTMLButtonElement>('.rdp-day_button:not([disabled])')!;
  expect(day).toBeTruthy();
  await user.click(day);
  const chosenDate = screen.getByRole('button', { name: 'Preferred date' }).textContent;
  expect(chosenDate).not.toContain('Choose a date');
  await user.click(screen.getByRole('button', { name: '− Hide details' }));
  expect(screen.queryByRole('textbox', { name: 'Location' })).toBeNull();
  await user.click(screen.getByRole('button', { name: '+ Add shoot details' }));
  expect((screen.getByRole('textbox', { name: 'Location' }) as HTMLInputElement).value).toBe('Kyiv studio');
  expect(screen.getByRole('button', { name: 'Preferred date' }).textContent).toBe(chosenDate);
  await user.click(screen.getByRole('button', { name: '− Hide details' }));
  await user.click(screen.getByRole('button', { name: 'Discuss the shoot →' }));
  await screen.findByText('Please contact me directly.');
  const payload = JSON.parse(fetch.mock.calls[0][1].body);
  expect(payload).toMatchObject({ location: 'Kyiv studio', message: 'Soft light', shootType: 'Portrait', consent: true });
  expect(payload.preferredDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await user.click(screen.getByRole('button', { name: 'Discuss the shoot →' }));
  await screen.findByText('Thank you. Your request has been sent.');
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(payload);
  await user.click(screen.getByRole('button', { name: '+ Add shoot details' }));
  expect((screen.getByRole('textbox', { name: 'Location' }) as HTMLInputElement).value).toBe('');
  expect((screen.getByRole('textbox', { name: 'Any preferences?' }) as HTMLTextAreaElement).value).toBe('');
  expect(screen.getByRole('button', { name: 'Preferred date' }).textContent).toContain('Choose a date');
});
