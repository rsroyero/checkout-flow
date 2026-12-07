import { Customer } from '../../../../domain/entities/customer';
import { Delivery } from '../../../../domain/entities/delivery';
import { Product } from '../../../../domain/entities/product';
import { Transaction } from '../../../../domain/entities/transaction';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { InsufficientStockError } from '../../../../domain/errors/insufficient-stock.error';
import { TransactionNotFoundError } from '../../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../../domain/errors/transaction-not-pending.error';
import { InMemoryProductRepository } from './in-memory-product.repository';
import { InMemoryTransactionRepository } from './in-memory-transaction.repository';

const createdAt = new Date('2026-12-06T15:00:00Z');

const product = new Product(
  'p-001',
  'Teclado mecánico',
  'Teclado con switches rojos',
  '/images/products/p-001.webp',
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

const createPending = (id: string, quantity = 2): Transaction =>
  Transaction.create(
    id,
    product,
    customer,
    quantity,
    300_000,
    1_000_000,
    15,
    createdAt,
  );

const deliveryFor = (transactionId: string): Delivery =>
  Delivery.create(
    `d-${transactionId}`,
    transactionId,
    'Calle 10 # 20-30',
    'Medellín',
    'Antioquia',
    undefined,
    createdAt,
  );

describe('InMemoryTransactionRepository', () => {
  let products: InMemoryProductRepository;
  let repository: InMemoryTransactionRepository;

  const stock = () => {
    const { availableStock, reservedStock } = products.get('p-001');
    return { availableStock, reservedStock };
  };

  const createStored = async (id = 't-001') => {
    const transaction = createPending(id);
    const delivery = deliveryFor(id);
    await repository.create(transaction, delivery);
    return { transaction, delivery };
  };

  beforeEach(() => {
    products = new InMemoryProductRepository([product]);
    repository = new InMemoryTransactionRepository(products);
  });

  describe('create', () => {
    it('stores the transaction with its delivery and reserves the stock', async () => {
      const stored = await createStored();

      await expect(repository.findById('t-001')).resolves.toEqual(stored);
      expect(stock()).toEqual({ availableStock: 8, reservedStock: 2 });
    });

    it('fails without storing anything when there is not enough stock', async () => {
      await expect(
        repository.create(createPending('t-001', 11), deliveryFor('t-001')),
      ).rejects.toThrow(new InsufficientStockError('p-001', 11, 10));
      await expect(repository.findById('t-001')).resolves.toBeNull();
      expect(stock()).toEqual({ availableStock: 10, reservedStock: 0 });
    });
  });

  describe('close', () => {
    it('sells the reserved stock when the transaction is approved', async () => {
      const { transaction, delivery } = await createStored();
      const approved = transaction.approve(createdAt);
      const assigned = delivery.assign(createdAt);

      await repository.close(approved, assigned);

      await expect(repository.findById('t-001')).resolves.toEqual({
        transaction: approved,
        delivery: assigned,
      });
      expect(stock()).toEqual({ availableStock: 8, reservedStock: 0 });
    });

    it('releases the reserved stock when the transaction is not approved', async () => {
      const { transaction, delivery } = await createStored();

      await repository.close(
        transaction.decline('Fondos insuficientes', createdAt),
        delivery.cancel(createdAt),
      );

      expect(stock()).toEqual({ availableStock: 10, reservedStock: 0 });
    });

    it('fails when the transaction was already closed', async () => {
      const { transaction, delivery } = await createStored();
      const approved = transaction.approve(createdAt);
      await repository.close(approved, delivery.assign(createdAt));

      await expect(
        repository.close(approved, delivery.assign(createdAt)),
      ).rejects.toThrow(
        new TransactionNotPendingError('t-001', TransactionStatus.APPROVED),
      );
      expect(stock()).toEqual({ availableStock: 8, reservedStock: 0 });
    });

    it('fails when the transaction does not exist', async () => {
      await expect(
        repository.close(
          createPending('t-999').approve(createdAt),
          deliveryFor('t-999'),
        ),
      ).rejects.toThrow(new TransactionNotFoundError('t-999'));
    });
  });

  describe('savePayment', () => {
    it('stores the payment data and keeps the delivery and the stock', async () => {
      const { transaction, delivery } = await createStored();
      const charged = transaction.attachPayment(
        'gw-123',
        'VISA',
        '4242',
        createdAt,
      );

      await repository.savePayment(charged);

      await expect(repository.findById('t-001')).resolves.toEqual({
        transaction: charged,
        delivery,
      });
      expect(stock()).toEqual({ availableStock: 8, reservedStock: 2 });
    });
  });

  describe('findExpiredPending', () => {
    it('returns only the PENDING transactions whose reservation has expired', async () => {
      const expired = await createStored('t-001');
      const { transaction, delivery } = await createStored('t-002');
      await repository.close(
        transaction.approve(createdAt),
        delivery.assign(createdAt),
      );
      const afterExpiration = new Date(
        expired.transaction.expiresAt.getTime() + 1,
      );

      await expect(
        repository.findExpiredPending(afterExpiration),
      ).resolves.toEqual([expired]);
    });

    it('returns nothing before the reservation expires', async () => {
      await createStored();

      await expect(repository.findExpiredPending(createdAt)).resolves.toEqual(
        [],
      );
    });
  });
});
