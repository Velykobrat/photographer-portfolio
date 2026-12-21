// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';

const scripts = () => document.head.querySelectorAll<HTMLScriptElement>('script[src*="/_vercel/insights/"], script[src*="vercel-scripts.com"]');
afterEach(() => {
  cleanup();
  scripts().forEach(script => script.remove());
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.history.replaceState(null, '', '/');
});

it('initializes once across StrictMode and route changes without collecting form values', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const queue = vi.fn();
  vi.stubGlobal('va', queue);
  vi.stubGlobal('vam', undefined);
  window.history.replaceState(null, '', '/uk/contacts');
  render(<StrictMode><App /></StrictMode>);
  expect(scripts()).toHaveLength(1);
  expect(scripts()[0].getAttribute('src')).toBe('/_vercel/insights/script.js');
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Ваше ім’я', { exact: false }), 'Private Name');
  await user.type(screen.getByLabelText('Як з вами зв’язатися?', { exact: false }), '@private-contact');
  expect(queue).not.toHaveBeenCalled();
  expect(JSON.stringify(scripts()[0].dataset)).not.toMatch(/Private Name|private-contact/);
  await user.click(screen.getByRole('link', { name: 'Портфоліо', exact: true }));
  await user.click(screen.getByRole('link', { name: 'Контакти', exact: true }));
  expect(scripts()).toHaveLength(1);
  expect(queue).not.toHaveBeenCalled();
});
