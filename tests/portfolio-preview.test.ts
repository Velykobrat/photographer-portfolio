import { expect, it } from 'vitest';
import { portfolioImageUrl } from '../src/utils/portfolioImages';

it('uses a 16:9 Sanity crop without losing crop and hotspot metadata', () => {
  const image = { asset: { _ref: 'image-abcdef123456-2000x3000-jpg' }, crop: { top: 0.1, bottom: 0.1, left: 0, right: 0 }, hotspot: { x: 0.25, y: 0.3, width: 0.2, height: 0.2 } };
  const url = new URL(portfolioImageUrl(image, 800, 'preview'));
  expect(url.searchParams.get('w')).toBe('800'); expect(url.searchParams.get('h')).toBe('450');
  expect(url.searchParams.get('fit')).toBe('crop'); expect(url.searchParams.has('rect')).toBe(true);
});
it('preserves normal and social image sizing while adding a Cloudinary landscape preview', () => {
  expect(portfolioImageUrl('cover', 800, 'preview')).toContain('c_fill,g_auto,w_800,h_450');
  expect(portfolioImageUrl('cover', 800)).not.toContain('h_450');
  expect(portfolioImageUrl('cover', 800, true)).toContain('w_1200,h_630');
});
