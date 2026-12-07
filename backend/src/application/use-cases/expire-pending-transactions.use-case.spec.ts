import { Customer } from '../../domain/entities/customer';
import { Delivery } from '../../domain/entities/delivery';
import { Product } from '../../domain/entities/product';
import { Transaction } from '../../domain/entities/transaction';
import { DeliveryStatus } from '../../domain/enums/delivery-status';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { TransactionNotPendingError } from '../../domain/errors/transaction-not-pending.error';
import { PaymentGateway } from '../../domain/ports/payment-gateway';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../domain/ports/transaction.repository';
import {
  ExpirePendingTransactionsUseCase,
  RESERVATION_EXPIRED_MESSAGE,
} from './expire-pending-transactions.use-case';

const createdAt = new Date('2026-12-06T15:00:00Z');
const runAt = new Date('2026-12-06T15:20:00Z');

const product = new Product(
  'p-001',
  'Teclado mecánico',
  'Teclado con switches rojos',
  'https://example.com/keyboard.png',
  1_200_000,
  'COP',
  10,
  0,
  createdAt,
  createdAt,
);
const customer = Customer.create(
  'c-001',
  'ana@example.com',
  'Ana Gómez',
  '3001234567',
  createdAt,
);

const buildPending = (
  id: string,
  gatewayTransactionId?: string,
): TransactionWithDelivery => {
  const created = Transaction.create(
    id,
    product,
    customer,
    2,
    300_000,
    1_000_000,
    15,
    createdAt,
  );
  return {
    transaction: gatewayTransactionId
      ? created.attachPayment(gatewayTransactionId, 'VISA', '4242', createdAt)
      : created,
    delivery: Delivery.create(
      `d-${id}`,
      id,
      'Calle 10 # 20-30',
      'Medellín',
      'Antioquia',
      undefined,
      createdAt,
    ),
  };
};

const providerReports = (status: TransactionStatus) => ({
  gatewayTransactionId: 'gw-123',
  status,
});

describe('ExpirePendingTransactionsUseCase', () => {
  const findExpiredPending: jest.MockedFunction<
    TransactionRepository['findExpiredPending']
  > = jest.fn();
  const close: jest.MockedFunction<TransactionRepository['close']> = jest.fn();
  const findPayment: jest.MockedFunction<PaymentGateway['findPayment']> =
    jest.fn();
  const useCase = new ExpirePendingTransactionsUseCase(
    {
      create: jest.fn(),
      close,
      savePayment: jest.fn(),
      findById: jest.fn(),
      findExpiredPending,
    },
    { createPayment: jest.fn(), findPayment },
  );

  beforeEach(() => {
    findExpiredPending.mockReset();
    close.mockReset();
    findPayment.mockReset();
  });

  describe('execute', () => {
    it('does nothing when no reservation has expired', async () => {
      findExpiredPending.mockResolvedValue([]);

      const result = await useCase.execute(runAt);

      expect(findExpiredPending).toHaveBeenCalledWith(runAt);
      expect(result).toEqual({ closed: [], failedTransactionIds: [] });
    });

    it('fails a transaction without payment and releases its stock', async () => {
      findExpiredPending.mockResolvedValue([buildPending('t-001')]);

      const { closed } = await useCase.execute(runAt);

      expect(findPayment).not.toHaveBeenCalled();
      expect(closed).toHaveLength(1);
      const [{ transaction, delivery }] = closed;
      expect(transaction.status).toBe(TransactionStatus.ERROR);
      expect(transaction.statusMessage).toBe(RESERVATION_EXPIRED_MESSAGE);
      expect(delivery.status).toBe(DeliveryStatus.CANCELLED);
      expect(close).toHaveBeenCalledWith(transaction, delivery);
    });

    it('applies the provider result when it already has one', async () => {
      findExpiredPending.mockResolvedValue([
        buildPending('t-001', 'gw-123'),
        buildPending('t-002', 'gw-456'),
      ]);
      findPayment
        .mockResolvedValueOnce(providerReports(TransactionStatus.APPROVED))
        .mockResolvedValueOnce(providerReports(TransactionStatus.DECLINED));

      const { closed } = await useCase.execute(runAt);

      expect(findPayment).toHaveBeenNthCalledWith(1, 'gw-123');
      expect(findPayment).toHaveBeenNthCalledWith(2, 'gw-456');
      expect(
        closed.map(({ transaction, delivery }) => [
          transaction.status,
          delivery.status,
        ]),
      ).toEqual([
        [TransactionStatus.APPROVED, DeliveryStatus.ASSIGNED],
        [TransactionStatus.DECLINED, DeliveryStatus.CANCELLED],
      ]);
      expect(close).toHaveBeenCalledTimes(2);
    });

    it('keeps the stock reserved while the provider has no result', async () => {
      findExpiredPending.mockResolvedValue([buildPending('t-001', 'gw-123')]);
      findPayment.mockResolvedValue(providerReports(TransactionStatus.PENDING));

      const result = await useCase.execute(runAt);

      expect(result).toEqual({ closed: [], failedTransactionIds: [] });
      expect(close).not.toHaveBeenCalled();
    });

    it('reports the transactions that could not be closed and closes the rest', async () => {
      findExpiredPending.mockResolvedValue([
        buildPending('t-001', 'gw-123'),
        buildPending('t-002'),
        buildPending('t-003'),
      ]);
      findPayment.mockRejectedValue(new Error('timeout'));
      close
        .mockResolvedValueOnce()
        .mockRejectedValueOnce(
          new TransactionNotPendingError('t-003', TransactionStatus.APPROVED),
        );

      const { closed, failedTransactionIds } = await useCase.execute(runAt);

      expect(closed.map(({ transaction }) => transaction.id)).toEqual([
        't-002',
      ]);
      expect(failedTransactionIds).toEqual(['t-001', 't-003']);
    });

    it('uses the current date when no date is given', async () => {
      const before = Date.now();
      findExpiredPending.mockResolvedValue([]);

      await useCase.execute();

      const [now] = findExpiredPending.mock.calls[0];
      expect(now.getTime()).toBeGreaterThanOrEqual(before);
    });
  });
});
