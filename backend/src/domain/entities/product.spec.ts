import { DomainError } from '../errors/domain-error';
import { InsufficientReservedStockError } from '../errors/insufficient-reserved-stock.error';
import { InsufficientStockError } from '../errors/insufficient-stock.error';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';
import { Customer } from './customer';
import { Product } from './product';
import { Transaction } from './transaction';

const createdAt = new Date('2026-12-01T10:00:00Z');
const now = new Date('2026-12-06T15:00:00Z');

const buildProduct = (availableStock: number, reservedStock: number) =>
  new Product(
    'p-001',
    'Teclado mecánico',
    'Teclado con switches rojos',
    'https://example.com/keyboard.png',
    1200000,
    'COP',
    availableStock,
    reservedStock,
    createdAt,
    createdAt,
  );

const pendingPurchase = (quantity: number): Transaction =>
  Transaction.create(
    't-001',
    buildProduct(10, 0),
    Customer.create('c-001', 'ana@example.com', 'Ana Gómez', '3001234567', now),
    quantity,
    300000,
    1000000,
    15,
    now,
  );

describe('Product', () => {
  describe('reserve', () => {
    it('moves the units from available to reserved', () => {
      const product = buildProduct(10, 0).reserve(2, now);

      expect(product.availableStock).toBe(8);
      expect(product.reservedStock).toBe(2);
    });

    it('allows reserving all the available units', () => {
      const product = buildProduct(2, 0).reserve(2, now);

      expect(product.availableStock).toBe(0);
      expect(product.reservedStock).toBe(2);
    });

    it('fails when there are not enough available units', () => {
      expect(() => buildProduct(1, 3).reserve(2, now)).toThrow(
        new InsufficientStockError('p-001', 2, 1),
      );
    });
  });

  describe('closeReservation', () => {
    it('sells the reserved units when the transaction was approved', () => {
      const product = buildProduct(8, 2).closeReservation(
        pendingPurchase(2).approve(now),
        now,
      );

      expect(product.availableStock).toBe(8);
      expect(product.reservedStock).toBe(0);
      expect(product.updatedAt).toBe(now);
    });

    it.each(
      Object.entries({
        DECLINED: pendingPurchase(2).decline('Fondos insuficientes', now),
        ERROR: pendingPurchase(2).fail('Reserva vencida', now),
      }),
    )('returns the units to the available stock when %s', (_, transaction) => {
      const product = buildProduct(8, 3).closeReservation(transaction, now);

      expect(product.availableStock).toBe(10);
      expect(product.reservedStock).toBe(1);
    });

    it('fails when fewer units are reserved than the transaction holds', () => {
      expect(() =>
        buildProduct(8, 1).closeReservation(pendingPurchase(2).approve(now)),
      ).toThrow(new InsufficientReservedStockError('p-001', 2, 1));
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();
      const product = buildProduct(8, 2).closeReservation(
        pendingPurchase(2).approve(now),
      );

      expect(product.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('quantity validation', () => {
    it.each([0, -1, 1.5, Number.NaN])('rejects %p as quantity', (quantity) => {
      expect(() => buildProduct(10, 0).reserve(quantity, now)).toThrow(
        new InvalidQuantityError(quantity),
      );
    });
  });

  describe('immutability', () => {
    it('returns a new product and leaves the original unchanged', () => {
      const original = buildProduct(10, 0);

      const reserved = original.reserve(2, now);

      expect(reserved).not.toBe(original);
      expect(original.availableStock).toBe(10);
      expect(original.reservedStock).toBe(0);
    });

    it('keeps the other fields and updates updatedAt', () => {
      const original = buildProduct(10, 0);

      const reserved = original.reserve(2, now);

      expect(reserved).toEqual(
        expect.objectContaining({
          id: original.id,
          name: original.name,
          description: original.description,
          imageUrl: original.imageUrl,
          priceInCents: original.priceInCents,
          currency: original.currency,
          createdAt,
          updatedAt: now,
        }),
      );
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();
      const reserved = buildProduct(8, 2).reserve(1);

      expect(reserved.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('errors', () => {
    it('are domain errors named after their class', () => {
      const error = new InsufficientStockError('p-001', 2, 1);

      expect(error).toBeInstanceOf(DomainError);
      expect(error.name).toBe('InsufficientStockError');
      expect(error.message).toBe(
        'Product p-001 has 1 units available, 2 requested',
      );
    });
  });
});
