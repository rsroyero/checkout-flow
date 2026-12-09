import { CARD_BRAND_NAMES } from './card';

export const cardLabel = (brand?: string, lastFour?: string): string =>
  `${(brand && CARD_BRAND_NAMES[brand]) ?? brand ?? 'Tarjeta'} •••• ${lastFour ?? '----'}`;
