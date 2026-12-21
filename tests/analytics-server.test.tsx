import { expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Analytics } from '@vercel/analytics/react';

it('renders the official React Analytics component safely without browser globals', () => {
  expect(typeof window).toBe('undefined');
  expect(renderToString(<Analytics />)).toBe('');
});
