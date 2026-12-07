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

const createCharged = () =>
  createPending().attachPayment('gw-123', 'VISA', '4242', createdAt);

const createPending = (quantity = 2) =>
  Transaction.create(
    't-001',
    product,
    customer,
    quantity,
    BASE_FEE,
    DELIVERY_FEE,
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
  });

  describe('approve', () => {
    it('moves a PENDING transaction to APPROVED and keeps the payment data', () => {
      const approved = createCharged().approve(later);

      expect(approved).toEqual(
        expect.objectContaining({
          status: TransactionStatus.APPROVED,
          gatewayTransactionId: 'gw-123',
          cardBrand: 'VISA',
          cardLastFour: '4242',
          statusMessage: undefined,
          updatedAt: later,
        }),
      );
    });
  });

  describe('decline', () => {
    it('moves a PENDING transaction to DECLINED with the reason', () => {
      const declined = createCharged().decline('Fondos insuficientes', later);

      expect(declined).toEqual(
        expect.objectContaining({
          status: TransactionStatus.DECLINED,
          gatewayTransactionId: 'gw-123',
          statusMessage: 'Fondos insuficientes',
          updatedAt: later,
        }),
      );
    });
  });

  describe('fail', () => {
    it('moves a PENDING transaction to ERROR with the reason and keeps the payment', () => {
      const failed = createCharged().fail('Timeout', later);

      expect(failed).toEqual(
        expect.objectContaining({
          status: TransactionStatus.ERROR,
          gatewayTransactionId: 'gw-123',
          statusMessage: 'Timeout',
          updatedAt: later,
        }),
      );
    });

    it('works without a payment when the provider was never reached', () => {
      const failed = createPending().fail('Reservation expired', later);

      expect(failed.status).toBe(TransactionStatus.ERROR);
      expect(failed.gatewayTransactionId).toBeUndefined();
    });
  });

  describe('closing only once', () => {
    const closed = {
      APPROVED: createCharged().approve(later),
      DECLINED: createCharged().decline('Rejected', later),
      ERROR: createPending().fail('Timeout', later),
    };

    it.each(Object.entries(closed))(
      'rejects any change on a %s transaction',
      (status, transaction) => {
        const expected = new TransactionNotPendingError(
          't-001',
          status as TransactionStatus,
        );

        expect(() => transaction.approve(later)).toThrow(expected);
        expect(() => transaction.decline('Again', later)).toThrow(expected);
        expect(() => transaction.fail('Again', later)).toThrow(expected);
        expect(() =>
          transaction.attachPayment('gw-2', 'VISA', '4242', later),
        ).toThrow(expected);
      },
    );
  });

  describe('stockChange', () => {
    it('reserves the units while pending', () => {
      expect(createPending(2).stockChange()).toEqual({
        available: -2,
        reserved: 2,
      });
    });

    it('sells the reserved units when approved', () => {
      expect(createPending(2).approve(later).stockChange()).toEqual({
        available: 0,
        reserved: -2,
      });
    });

    it.each(
      Object.entries({
        DECLINED: createPending(2).decline('Rejected', later),
        ERROR: createPending(2).fail('Timeout', later),
      }),
    )('returns the reserved units when %s', (_, transaction) => {
      expect(transaction.stockChange()).toEqual({ available: 2, reserved: -2 });
    });
  });

  describe('immutability', () => {
    it('returns a new transaction and leaves the original unchanged', () => {
      const pending = createPending();

      const approved = pending.approve(later);

      expect(approved).not.toBe(pending);
      expect(pending.status).toBe(TransactionStatus.PENDING);
      expect(pending.gatewayTransactionId).toBeUndefined();
    });

    it('keeps the amounts and dates of the original', () => {
      const pending = createPending();

      const approved = pending.approve(later);

      expect(approved).toEqual(
        expect.objectContaining({
          quantity: pending.quantity,
          totalAmountInCents: pending.totalAmountInCents,
          createdAt: pending.createdAt,
        }),
      );
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();
      const pending = createPending();

      const results = [
        pending.approve(),
        pending.decline('Rejected'),
        pending.fail('Timeout'),
        pending.attachPayment('gw-123'),
      ];

      for (const result of results) {
        expect(result.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
      }
    });
  });
});
