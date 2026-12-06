import { DeliveryStatus } from '../enums/delivery-status';
import { DeliveryNotPendingError } from '../errors/delivery-not-pending.error';
import { Delivery } from './delivery';

const createdAt = new Date('2026-12-06T15:00:00Z');
const later = new Date('2026-12-06T15:05:00Z');

const createPending = (postalCode?: string) =>
  Delivery.create(
    'd-001',
    't-001',
    'Calle 10 # 20-30',
    'Bogotá',
    'Cundinamarca',
    postalCode,
    createdAt,
  );

describe('Delivery', () => {
  describe('create', () => {
    it('creates a PENDING delivery for the transaction', () => {
      const delivery = createPending('110111');

      expect(delivery).toEqual(
        expect.objectContaining({
          id: 'd-001',
          transactionId: 't-001',
          addressLine: 'Calle 10 # 20-30',
          city: 'Bogotá',
          region: 'Cundinamarca',
          postalCode: '110111',
          status: DeliveryStatus.PENDING,
          createdAt,
          updatedAt: createdAt,
        }),
      );
    });

    it('allows a delivery without postal code', () => {
      expect(createPending().postalCode).toBeUndefined();
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();

      const delivery = Delivery.create(
        'd-001',
        't-001',
        'Calle 10 # 20-30',
        'Bogotá',
        'Cundinamarca',
      );

      expect(delivery.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('assign', () => {
    it('moves a PENDING delivery to ASSIGNED', () => {
      const assigned = createPending().assign(later);

      expect(assigned.status).toBe(DeliveryStatus.ASSIGNED);
      expect(assigned.updatedAt).toBe(later);
    });
  });

  describe('cancel', () => {
    it('moves a PENDING delivery to CANCELLED', () => {
      const cancelled = createPending().cancel(later);

      expect(cancelled.status).toBe(DeliveryStatus.CANCELLED);
      expect(cancelled.updatedAt).toBe(later);
    });
  });

  describe('closing only once', () => {
    const closed = {
      ASSIGNED: createPending().assign(later),
      CANCELLED: createPending().cancel(later),
    };

    it.each(Object.entries(closed))(
      'rejects any change on a %s delivery',
      (status, delivery) => {
        const expected = new DeliveryNotPendingError(
          'd-001',
          status as DeliveryStatus,
        );

        expect(() => delivery.assign(later)).toThrow(expected);
        expect(() => delivery.cancel(later)).toThrow(expected);
      },
    );
  });

  describe('immutability', () => {
    it('returns a new delivery and leaves the original unchanged', () => {
      const pending = createPending('110111');

      const assigned = pending.assign(later);

      expect(assigned).not.toBe(pending);
      expect(pending.status).toBe(DeliveryStatus.PENDING);
      expect(assigned).toEqual(
        expect.objectContaining({
          id: pending.id,
          transactionId: pending.transactionId,
          addressLine: pending.addressLine,
          city: pending.city,
          region: pending.region,
          postalCode: pending.postalCode,
          createdAt: pending.createdAt,
        }),
      );
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();
      const pending = createPending();

      const results = [pending.assign(), pending.cancel()];

      for (const result of results) {
        expect(result.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
      }
    });
  });
});
