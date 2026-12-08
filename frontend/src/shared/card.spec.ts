import {
  detectCardBrand,
  digitsOnly,
  formatCardNumber,
  formatExpiry,
  isExpired,
  parseExpiry,
  passesLuhn,
} from './card';

describe('card helpers', () => {
  it('keeps only the digits', () => {
    expect(digitsOnly('4242-4242 42')).toBe('4242424242');
  });

  it.each([
    ['4242 4242 4242 4242', 'VISA'],
    ['5555 5555 5555 4444', 'MASTERCARD'],
    ['2221 0000 0000 0009', 'MASTERCARD'],
    ['2720 9900 0000 0000', 'MASTERCARD'],
    ['2220 9900 0000 0000', null],
    ['2721 0000 0000 0000', null],
    ['3782 822463 10005', null],
    ['', null],
  ])('detects the brand of %p', (cardNumber, brand) => {
    expect(detectCardBrand(cardNumber)).toBe(brand);
  });

  it('groups the digits by four and stops at 16', () => {
    expect(formatCardNumber('42424242424242429999')).toBe(
      '4242 4242 4242 4242',
    );
  });

  it.each([
    ['1', '1'],
    ['12', '12'],
    ['1230', '12/30'],
    ['12/305', '12/30'],
  ])('formats the expiry %p as %p', (value, formatted) => {
    expect(formatExpiry(value)).toBe(formatted);
  });

  it.each([
    ['4242424242424242', true],
    ['5555555555554444', true],
    ['4242424242424241', false],
    ['', false],
  ])('checks the Luhn digit of %p', (cardNumber, valid) => {
    expect(passesLuhn(cardNumber)).toBe(valid);
  });

  it.each([
    ['12/30', { month: '12', year: '30' }],
    ['00/30', null],
    ['13/30', null],
    ['1230', null],
  ])('parses the expiry %p', (value, expiry) => {
    expect(parseExpiry(value)).toEqual(expiry);
  });

  it.each([
    [{ month: '11', year: '26' }, true],
    [{ month: '12', year: '25' }, true],
    [{ month: '12', year: '26' }, false],
    [{ month: '01', year: '27' }, false],
  ])('knows whether %p is expired in December 2026', (expiry, expired) => {
    expect(isExpired(expiry, new Date(2026, 11, 7))).toBe(expired);
  });
});
