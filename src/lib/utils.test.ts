import { describe, it, expect } from 'vitest';
import { buildPaypalMeUrl } from './utils';

describe('buildPaypalMeUrl', () => {
  it('ajoute le montant et la devise au format PayPal.me', () => {
    expect(buildPaypalMeUrl('popotefor', 12.3)).toBe('https://www.paypal.me/popotefor/12.30EUR');
  });

  it('utilise toujours le point comme séparateur décimal', () => {
    expect(buildPaypalMeUrl('popotefor', 7)).toBe('https://www.paypal.me/popotefor/7.00EUR');
    expect(buildPaypalMeUrl('popotefor', 1234.567)).toBe('https://www.paypal.me/popotefor/1234.57EUR');
  });

  it('retombe sur le lien nu si le montant est nul ou négatif', () => {
    expect(buildPaypalMeUrl('popotefor', 0)).toBe('https://www.paypal.me/popotefor');
    expect(buildPaypalMeUrl('popotefor', -5)).toBe('https://www.paypal.me/popotefor');
  });
});
