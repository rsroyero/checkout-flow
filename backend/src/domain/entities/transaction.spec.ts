import { TransactionStatus } from '../enums/transaction-status';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';
import { TransactionNotPendingError } from '../errors/transaction-not-pending.error';
import { Customer } from './customer';
import { Product } from './product';
import { Transaction } from './transaction';

const createdAt = new Date('2026-12-06T15:00:00Z');
const later = new Date('2026-12-06T15:05:00Z');

const product = new Product(
  'p-001',
  'Teclado mecánico',
  'Teclado con switches rojos',
  'https://example.com/keyboard.png',
  1200000,
  'COP',
  10,
  0,
  createdAt,
  createdAt,
);

const customer = new Customer(
  'c-001',
  'ana@example.com',
  'Ana Gómez',
  '3001234567',
  createdAt,
  createdAt,
);

const BASE_FEE = 300000;
const DELIVERY_FEE = 1000000;
const RESERVATION_MINUTES = 15;

const createPending = (quantity = 2) =>
  Transaction.create(
    't-001',
    product,
    customer,
    quantity,
    BASE_FEE,
    DELIVERY_FEE,
    RESERVATION_MINUTES,
    createdAt,
  );

describe('Transaction', () => {
  describe('create', () => {
    it('creates a PENDING transaction with the product and customer data', () => {
      const transaction = createPending();

      expect(transaction).toEqual(
        expect.objectContaining({
          id: 't-001',
          status: TransactionStatus.PENDING,
          productId: 'p-001',
          customerId: 'c-001',
          customerEmail: 'ana@example.com',
          quantity: 2,
          currency: 'COP',
          createdAt,
          updatedAt: createdAt,
        }),
      );
    });

    it('calculates the amounts: unit price × quantity + base fee + delivery fee', () => {
      const transaction = createPending(2);

      expect(transaction.unitPriceInCents).toBe(1200000);
      expect(transaction.productAmountInCents).toBe(2400000);
      expect(transaction.baseFeeInCents).toBe(BASE_FEE);
      expect(transaction.deliveryFeeInCents).toBe(DELIVERY_FEE);
      expect(transaction.totalAmountInCents).toBe(3700000);
    });

    it('sets the reservation expiry after the given minutes', () => {
      const transaction = createPending();

      expect(transaction.expiresAt).toEqual(new Date('2026-12-06T15:15:00Z'));
    });

    it('has no payment data yet', () => {
      const transaction = createPending();

      expect(transaction.gatewayTransactionId).toBeUndefined();
      expect(transaction.statusMessage).toBeUndefined();
      expect(transaction.cardBrand).toBeUndefined();
      expect(transaction.cardLastFour).toBeUndefined();
    });

    it.each([0, -1, 1.5])('rejects %p as quantity', (quantity) => {
      expect(() => createPending(quantity)).toThrow(InvalidQuantityError);
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();

      const transaction = Transaction.create(
        't-001',
        product,
        customer,
        1,
        BASE_FEE,
        DELIVERY_FEE,
        RESERVATION_MINUTES,
      );

      expect(transaction.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('attachPayment', () => {
    it('stores the payment data and keeps the transaction PENDING', () => {
      const withPayment = createPending().attachPayment(
        'gw-123',
        'VISA',
        '4242',
        later,
      );

      expect(withPayment).toEqual(
        expect.objectContaining({
          status: TransactionStatus.PENDING,
          gatewayTransactionId: 'gw-123',
          cardBrand: 'VISA',
          cardLastFour: '4242',
          updatedAt: later,
        }),
      );
    });

    it('allows a payment without card data', () => {
      const withPayment = createPending().attachPayment(
        'gw-123',
        undefined,
        undefined,
        later,
      );

      expect(withPayment.gatewayTransactionId).toBe('gw-123');
      expect(withPayment.cardBrand).toBeUndefined();
      expect(withPayment.cardLastFour).toBeUndefined();
    });

    it('keeps the payment data when the transaction is closed later', () => {
      const approved = createPending()
        .attachPayment('gw-123', 'VISA', '4242', later)
        .approve('gw-123', later);

      expect(approved).toEqual(
        expect.objectContaining({
          status: TransactionStatus.APPROVED,
          cardBrand: 'VISA',
          cardLastFour: '4242',
        }),
      );
    });

    it('keeps the provider id when it fails without one', () => {
      const failed = createPending()
        .attachPayment('gw-123', 'VISA', '4242', later)
        .fail('Reservation expired', undefined, later);

      expect(failed.gatewayTransactionId).toBe('gw-123');
    });
  });

  describe('approve', () => {
    it('moves a PENDING transaction to APPROVED with the provider id', () => {
      const approved = createPending().approve('gw-123', later);

      expect(approved.status).toBe(TransactionStatus.APPROVED);
      expect(approved.gatewayTransactionId).toBe('gw-123');
      expect(approved.statusMessage).toBeUndefined();
      expect(approved.updatedAt).toBe(later);
    });
  });

  describe('decline', () => {
    it('moves a PENDING transaction to DECLINED with the reason', () => {
      const declined = createPending().decline(
        'gw-123',
        'Fondos insuficientes',
        later,
      );

      expect(declined.status).toBe(TransactionStatus.DECLINED);
      expect(declined.gatewayTransactionId).toBe('gw-123');
      expect(declined.statusMessage).toBe('Fondos insuficientes');
      expect(declined.updatedAt).toBe(later);
    });
  });

  describe('fail', () => {
    it('moves a PENDING transaction to ERROR with the reason', () => {
      const failed = createPending().fail('Timeout', 'gw-123', later);

      expect(failed.status).toBe(TransactionStatus.ERROR);
      expect(failed.gatewayTransactionId).toBe('gw-123');
      expect(failed.statusMessage).toBe('Timeout');
      expect(failed.updatedAt).toBe(later);
    });

    it('works without a provider id when the payment never reached it', () => {
      const failed = createPending().fail(
        'Reservation expired',
        undefined,
        later,
      );

      expect(failed.status).toBe(TransactionStatus.ERROR);
      expect(failed.gatewayTransactionId).toBeUndefined();
    });
  });

  describe('closing only once', () => {
    const closed = {
      APPROVED: createPending().approve('gw-1', later),
      DECLINED: createPending().decline('gw-1', 'Rejected', later),
      ERROR: createPending().fail('Timeout', 'gw-1', later),
    };

    it.each(Object.entries(closed))(
      'rejects any change on a %s transaction',
      (status, transaction) => {
        const expected = new TransactionNotPendingError(
          't-001',
          status as TransactionStatus,
        );

        expect(() => transaction.approve('gw-2', later)).toThrow(expected);
        expect(() => transaction.decline('gw-2', 'Again', later)).toThrow(
          expected,
        );
        expect(() => transaction.fail('Again', 'gw-2', later)).toThrow(
          expected,
        );
        expect(() =>
          transaction.attachPayment('gw-2', 'VISA', '4242', later),
        ).toThrow(expected);
      },
    );
  });

  describe('immutability', () => {
    it('returns a new transaction and leaves the original unchanged', () => {
      const pending = createPending();

      const approved = pending.approve('gw-123', later);

      expect(approved).not.toBe(pending);
      expect(pending.status).toBe(TransactionStatus.PENDING);
      expect(pending.gatewayTransactionId).toBeUndefined();
    });

    it('keeps the amounts and dates of the original', () => {
      const pending = createPending();

      const approved = pending.approve('gw-123', later);

      expect(approved).toEqual(
        expect.objectContaining({
          quantity: pending.quantity,
          totalAmountInCents: pending.totalAmountInCents,
          expiresAt: pending.expiresAt,
          createdAt: pending.createdAt,
        }),
      );
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();
      const pending = createPending();

      const results = [
        pending.approve('gw-123'),
        pending.decline('gw-123', 'Rejected'),
        pending.fail('Timeout'),
        pending.attachPayment('gw-123'),
      ];

      for (const result of results) {
        expect(result.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
      }
    });
  });
});
