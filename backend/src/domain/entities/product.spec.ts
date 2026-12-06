import { DomainError } from '../errors/domain-error';
import { InsufficientReservedStockError } from '../errors/insufficient-reserved-stock.error';
import { InsufficientStockError } from '../errors/insufficient-stock.error';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';
import { Product } from './product';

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

  describe('confirmReservation', () => {
    it('removes the units from the reservation when the payment is approved', () => {
      const product = buildProduct(8, 2).confirmReservation(2, now);

      expect(product.availableStock).toBe(8);
      expect(product.reservedStock).toBe(0);
    });

    it('fails when there are not enough reserved units', () => {
      expect(() => buildProduct(8, 1).confirmReservation(2, now)).toThrow(
        new InsufficientReservedStockError('p-001', 2, 1),
      );
    });
  });

  describe('releaseReservation', () => {
    it('returns the units to the available stock when the payment fails', () => {
      const product = buildProduct(8, 2).releaseReservation(2, now);

      expect(product.availableStock).toBe(10);
      expect(product.reservedStock).toBe(0);
    });

    it('fails when there are not enough reserved units', () => {
      expect(() => buildProduct(8, 1).releaseReservation(2, now)).toThrow(
        new InsufficientReservedStockError('p-001', 2, 1),
      );
    });
  });

  describe('full flow from the documentation', () => {
    it('reserves 2 of 10 units and sells them when the payment is approved', () => {
      const reserved = buildProduct(10, 0).reserve(2, now);
      const sold = reserved.confirmReservation(2, now);

      expect([sold.availableStock, sold.reservedStock]).toEqual([8, 0]);
    });

    it('reserves 2 of 10 units and returns them when the payment fails', () => {
      const reserved = buildProduct(10, 0).reserve(2, now);
      const released = reserved.releaseReservation(2, now);

      expect([released.availableStock, released.reservedStock]).toEqual([
        10, 0,
      ]);
    });
  });

  describe('quantity validation', () => {
    it.each([0, -1, 1.5, Number.NaN])(
      'rejects %p as quantity in every operation',
      (quantity) => {
        const product = buildProduct(10, 10);

        expect(() => product.reserve(quantity, now)).toThrow(
          InvalidQuantityError,
        );
        expect(() => product.confirmReservation(quantity, now)).toThrow(
          InvalidQuantityError,
        );
        expect(() => product.releaseReservation(quantity, now)).toThrow(
          InvalidQuantityError,
        );
      },
    );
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
      const product = buildProduct(8, 2);

      const results = [
        product.reserve(1),
        product.confirmReservation(1),
        product.releaseReservation(1),
      ];

      for (const result of results) {
        expect(result.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
      }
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
