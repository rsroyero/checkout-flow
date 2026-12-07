const CENTS_PER_UNIT = 100;

export const formatMoney = (amountInCents: number, currency: string): string =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amountInCents / CENTS_PER_UNIT);
