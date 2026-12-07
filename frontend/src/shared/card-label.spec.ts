import { cardLabel } from './card-label';

describe('cardLabel', () => {
  it.each([
    ['VISA', '4242', 'Visa •••• 4242'],
    ['MASTERCARD', '4444', 'Mastercard •••• 4444'],
    ['AMEX', '0005', 'AMEX •••• 0005'],
    [undefined, undefined, 'Tarjeta •••• ----'],
  ])('describes %p ending in %p', (brand, lastFour, label) => {
    expect(cardLabel(brand, lastFour)).toBe(label);
  });
});
