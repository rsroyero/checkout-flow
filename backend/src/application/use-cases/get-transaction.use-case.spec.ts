import { Customer } from '../../domain/entities/customer';
import { Delivery } from '../../domain/entities/delivery';
import { Product } from '../../domain/entities/product';
import { Transaction } from '../../domain/entities/transaction';
import { DeliveryStatus } from '../../domain/enums/delivery-status';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import { PaymentGateway } from '../../domain/ports/payment-gateway';
import { TransactionRepository } from '../../domain/ports/transaction.repository';
import { GetTransactionUseCase } from './get-transaction.use-case';

const createdAt = new Date('2026-12-06T15:00:00Z');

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
const pending = Transaction.create(
  't-001',
  product,
  customer,
  2,
  300_000,
  1_000_000,
  15,
  createdAt,
);
const charged = pending.attachPayment('gw-123', 'VISA', '4242', createdAt);
const delivery = Delivery.create(
  'd-001',
  't-001',
  'Calle 10 # 20-30',
  'Medellín',
  'Antioquia',
  '050021',
  createdAt,
);

describe('GetTransactionUseCase', () => {
  const findById: jest.MockedFunction<TransactionRepository['findById']> =
    jest.fn();
  const close: jest.MockedFunction<TransactionRepository['close']> = jest.fn();
  const findPayment: jest.MockedFunction<PaymentGateway['findPayment']> =
    jest.fn();
  const useCase = new GetTransactionUseCase(
    {
      create: jest.fn(),
      close,
      savePayment: jest.fn(),
      findById,
      findExpiredPending: jest.fn(),
    },
    { createPayment: jest.fn(), findPayment },
  );

  beforeEach(() => {
    findById.mockReset();
    close.mockReset();
    findPayment.mockReset();
  });

  describe('execute', () => {
    it('fails when the transaction does not exist', async () => {
      findById.mockResolvedValue(null);

      await expect(useCase.execute('t-999')).rejects.toThrow(
        new TransactionNotFoundError('t-999'),
      );
    });

    it('returns a closed transaction without asking the provider', async () => {
      const stored = {
        transaction: charged.approve('gw-123', createdAt),
        delivery: delivery.assign(createdAt),
      };
      findById.mockResolvedValue(stored);

      await expect(useCase.execute('t-001')).resolves.toBe(stored);
      expect(findPayment).not.toHaveBeenCalled();
    });

    it('returns a PENDING transaction without a payment as it is', async () => {
      const stored = { transaction: pending, delivery };
      findById.mockResolvedValue(stored);

      await expect(useCase.execute('t-001')).resolves.toBe(stored);
      expect(findPayment).not.toHaveBeenCalled();
    });

    it('keeps the transaction PENDING while the provider has no result', async () => {
      findById.mockResolvedValue({ transaction: charged, delivery });
      findPayment.mockResolvedValue({
        gatewayTransactionId: 'gw-123',
        status: TransactionStatus.PENDING,
      });

      const result = await useCase.execute('t-001');

      expect(findPayment).toHaveBeenCalledWith('gw-123');
      expect(result).toEqual({ transaction: charged, delivery });
      expect(close).not.toHaveBeenCalled();
    });

    it('approves the transaction and assigns the delivery when the provider approved it', async () => {
      findById.mockResolvedValue({ transaction: charged, delivery });
      findPayment.mockResolvedValue({
        gatewayTransactionId: 'gw-123',
        status: TransactionStatus.APPROVED,
        cardBrand: 'VISA',
        cardLastFour: '4242',
      });

      const result = await useCase.execute('t-001');

      expect(result.transaction.status).toBe(TransactionStatus.APPROVED);
      expect(result.delivery.status).toBe(DeliveryStatus.ASSIGNED);
      expect(close).toHaveBeenCalledWith(result.transaction, result.delivery);
    });

    it('declines the transaction and cancels the delivery when the provider declined it', async () => {
      findById.mockResolvedValue({ transaction: charged, delivery });
      findPayment.mockResolvedValue({
        gatewayTransactionId: 'gw-123',
        status: TransactionStatus.DECLINED,
        statusMessage: 'Fondos insuficientes',
      });

      const result = await useCase.execute('t-001');

      expect(result.transaction.status).toBe(TransactionStatus.DECLINED);
      expect(result.transaction.statusMessage).toBe('Fondos insuficientes');
      expect(result.transaction.cardLastFour).toBe('4242');
      expect(result.delivery.status).toBe(DeliveryStatus.CANCELLED);
      expect(close).toHaveBeenCalledWith(result.transaction, result.delivery);
    });

    it('propagates the error when the provider cannot be reached', async () => {
      findById.mockResolvedValue({ transaction: charged, delivery });
      findPayment.mockRejectedValue(new Error('timeout'));

      await expect(useCase.execute('t-001')).rejects.toThrow('timeout');
      expect(close).not.toHaveBeenCalled();
    });
  });
});
