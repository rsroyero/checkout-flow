export type CardBrand = 'VISA' | 'MASTERCARD';

export const CARD_BRAND_NAMES: Record<string, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
};

const MASTERCARD_PREFIX = /^(5[1-5]|2(22[1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720))/;
const MAX_CARD_DIGITS = 16;

export const digitsOnly = (value: string): string => value.replace(/\D/g, '');

export const detectCardBrand = (cardNumber: string): CardBrand | null => {
  const digits = digitsOnly(cardNumber);
  if (digits.startsWith('4')) {
    return 'VISA';
  }
  return MASTERCARD_PREFIX.test(digits) ? 'MASTERCARD' : null;
};

export const formatCardNumber = (value: string): string =>
  digitsOnly(value)
    .slice(0, MAX_CARD_DIGITS)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

export const formatExpiry = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 4);
  return digits.length > 2
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits;
};

export const passesLuhn = (cardNumber: string): boolean => {
  const digits = digitsOnly(cardNumber);
  const sum = [...digits].reverse().reduce((total, char, index) => {
    const digit = Number(char);
    if (index % 2 === 0) {
      return total + digit;
    }
    const doubled = digit * 2;
    return total + (doubled > 9 ? doubled - 9 : doubled);
  }, 0);
  return digits.length > 0 && sum % 10 === 0;
};

export type Expiry = { month: string; year: string };

export const parseExpiry = (value: string): Expiry | null => {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) {
    return null;
  }
  return { month: match[1], year: match[2] };
};

export const isExpired = ({ month, year }: Expiry, now: Date): boolean => {
  const expiryYear = 2000 + Number(year);
  const currentMonth = now.getMonth() + 1;
  return (
    expiryYear < now.getFullYear() ||
    (expiryYear === now.getFullYear() && Number(month) < currentMonth)
  );
};
