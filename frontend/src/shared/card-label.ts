const BRAND_NAMES: Record<string, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
};

export const cardLabel = (brand?: string, lastFour?: string): string =>
  `${(brand && BRAND_NAMES[brand]) ?? brand ?? 'Tarjeta'} •••• ${lastFour ?? '----'}`;
