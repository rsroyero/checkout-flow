import type { Fees, Product, Transaction } from '../services/api-client';
import type { Services } from '../services/services';

export const keyboard: Product = {
  id: 'mechanical-keyboard',
  name: 'Teclado mecánico',
  description: 'Teclado 75 % con switches rojos.',
  imageUrl: '/images/products/mechanical-keyboard.svg',
  priceInCents: 18_990_000,
  currency: 'COP',
  availableStock: 10,
};

export const mouse: Product = {
  ...keyboard,
  id: 'wireless-mouse',
  name: 'Mouse inalámbrico',
  priceInCents: 8_990_000,
  availableStock: 0,
};

export const fees: Fees = {
  baseFeeInCents: 300_000,
  deliveryFeeInCents: 1_000_000,
};

export const customer = {
  email: 'ana@example.com',
  fullName: 'Ana Gómez',
  phoneNumber: '3001234567',
};

export const delivery = {
  addressLine: 'Calle 10 # 20-30',
  city: 'Medellín',
  region: 'Antioquia',
};

export const tokenizedCard = {
  token: 'tok_test_1',
  brand: 'VISA' as const,
  lastFour: '4242',
};

export const transaction = (
  status: Transaction['status'],
  statusMessage?: string,
): Transaction => ({
  id: 't-001',
  status,
  statusMessage,
  productId: keyboard.id,
  quantity: 2,
  productAmountInCents: 37_980_000,
  baseFeeInCents: 300_000,
  deliveryFeeInCents: 1_000_000,
  totalAmountInCents: 39_280_000,
  currency: 'COP',
  cardBrand: 'VISA',
  cardLastFour: '4242',
  delivery: { status: 'ASSIGNED', ...delivery },
});

export const fakeServices = () => {
  const services = {
    api: {
      getProducts: jest.fn(() => Promise.resolve([keyboard, mouse])),
      getFees: jest.fn(() => Promise.resolve(fees)),
      createTransaction: jest.fn(() => Promise.resolve(transaction('PENDING'))),
      getTransaction: jest.fn(() => Promise.resolve(transaction('APPROVED'))),
    },
    cardTokenizer: { tokenize: jest.fn(() => Promise.resolve(tokenizedCard)) },
    delay: jest.fn(() => Promise.resolve()),
  } satisfies Services;
  return services;
};
