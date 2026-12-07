import { Customer } from '../../domain/entities/customer';
import { Delivery } from '../../domain/entities/delivery';
import { Product } from '../../domain/entities/product';
import { Transaction } from '../../domain/entities/transaction';
import { DeliveryStatus } from '../../domain/enums/delivery-status';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import { InvalidQuantityError } from '../../domain/errors/invalid-quantity.error';
import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import { TransactionNotPendingError } from '../../domain/errors/transaction-not-pending.error';
import { CustomerRepository } from '../../domain/ports/customer.repository';
import { IdGenerator } from '../../domain/ports/id-generator';
import {
  PaymentGateway,
  PaymentResult,
} from '../../domain/ports/payment-gateway';
import { ProductRepository } from '../../domain/ports/product.repository';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../domain/ports/transaction.repository';
import {
  PAYMENT_DECLINED_MESSAGE,
  PAYMENT_FAILED_MESSAGE,
} from '../payment/payment-result';
import {
  CreateTransactionInput,
  CreateTransactionUseCase,
  PAYMENT_PROVIDER_UNAVAILABLE_MESSAGE,
} from './create-transaction.use-case';

class InMemoryProductRepository implements ProductRepository {
  readonly products = new Map<string, Product>();

  findAll(): Promise<Product[]> {
    return Promise.resolve([...this.products.values()]);
  }

  findById(id: string): Promise<Product | null> {
    return Promise.resolve(this.products.get(id) ?? null);
  }

  get(id: string): Product {
    const product = this.products.get(id);
    if (!product) {
      throw new ProductNotFoundError(id);
    }
    return product;
  }
}

class InMemoryCustomerRepository implements CustomerRepository {
  readonly customers = new Map<string, Customer>();

  findByEmail(email: string): Promise<Customer | null> {
    return Promise.resolve(this.customers.get(email) ?? null);
  }

  save(customer: Customer): Promise<void> {
    this.customers.set(customer.email, customer);
    return Promise.resolve();
  }
}

class InMemoryTransactionRepository implements TransactionRepository {
  readonly records = new Map<string, TransactionWithDelivery>();

  constructor(private readonly productRepository: InMemoryProductRepository) {}

  create(transaction: Transaction, delivery: Delivery): Promise<void> {
    const product = this.productRepository.get(transaction.productId);
    this.productRepository.products.set(
      product.id,
      product.reserve(transaction.quantity),
    );
    this.records.set(transaction.id, { transaction, delivery });
    return Promise.resolve();
  }

  close(transaction: Transaction, delivery: Delivery): Promise<void> {
    const stored = this.pending(transaction.id);
    const product = this.productRepository.get(transaction.productId);
    const { quantity } = transaction;
    this.productRepository.products.set(
      product.id,
      transaction.status === TransactionStatus.APPROVED
        ? adjustStock(product, 0, -quantity)
        : adjustStock(product, quantity, -quantity),
    );
    this.records.set(stored.transaction.id, { transaction, delivery });
    return Promise.resolve();
  }

  savePayment(transaction: Transaction): Promise<void> {
    const stored = this.pending(transaction.id);
    this.records.set(transaction.id, { ...stored, transaction });
    return Promise.resolve();
  }

  findById(id: string): Promise<TransactionWithDelivery | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }

  findExpiredPending(): Promise<TransactionWithDelivery[]> {
    return Promise.resolve([]);
  }

  private pending(id: string): TransactionWithDelivery {
    const stored = this.records.get(id);
    if (!stored) {
      throw new Error(`Transaction ${id} was not created`);
    }
    if (stored.transaction.status !== TransactionStatus.PENDING) {
      throw new TransactionNotPendingError(id, stored.transaction.status);
    }
    return stored;
  }
}

class SequentialIdGenerator implements IdGenerator {
  private count = 0;

  generate(): string {
    this.count += 1;
    return `id-${this.count}`;
  }
}

const createdAt = new Date('2026-12-06T15:00:00Z');

const adjustStock = (
  product: Product,
  availableChange: number,
  reservedChange: number,
): Product =>
  new Product(
    product.id,
    product.name,
    product.description,
    product.imageUrl,
    product.priceInCents,
    product.currency,
    product.availableStock + availableChange,
    product.reservedStock + reservedChange,
    product.createdAt,
    product.updatedAt,
  );
const PRICE = 1_200_000;
const BASE_FEE = 300_000;
const DELIVERY_FEE = 1_000_000;

const buildProduct = (availableStock: number): Product =>
  new Product(
    'p-001',
    'Teclado mecánico',
    'Teclado con switches rojos',
    'https://example.com/keyboard.png',
    PRICE,
    'COP',
    availableStock,
    0,
    createdAt,
    createdAt,
  );

const buildInput = (
  overrides: Partial<CreateTransactionInput> = {},
): CreateTransactionInput => ({
  productId: 'p-001',
  quantity: 2,
  cardToken: 'tok_test_123',
  customer: {
    email: 'Ana@Example.com ',
    fullName: 'Ana Gómez',
    phoneNumber: '3001234567',
  },
  delivery: {
    addressLine: 'Calle 10 # 20-30',
    city: 'Medellín',
    region: 'Antioquia',
    postalCode: '050021',
  },
  ...overrides,
});

const paymentResult = (
  status: TransactionStatus,
  statusMessage?: string,
): PaymentResult => ({
  gatewayTransactionId: 'gw-123',
  status,
  statusMessage,
  cardBrand: 'VISA',
  cardLastFour: '4242',
});

describe('CreateTransactionUseCase', () => {
  let products: InMemoryProductRepository;
  let customers: InMemoryCustomerRepository;
  let transactions: InMemoryTransactionRepository;
  const createPayment: jest.MockedFunction<PaymentGateway['createPayment']> =
    jest.fn();
  let useCase: CreateTransactionUseCase;

  beforeEach(() => {
    products = new InMemoryProductRepository();
    products.products.set('p-001', buildProduct(10));
    customers = new InMemoryCustomerRepository();
    transactions = new InMemoryTransactionRepository(products);
    createPayment.mockReset();
    useCase = new CreateTransactionUseCase(
      products,
      customers,
      transactions,
      { createPayment, findPayment: jest.fn() },
      new SequentialIdGenerator(),
      {
        baseFeeInCents: BASE_FEE,
        deliveryFeeInCents: DELIVERY_FEE,
        reservationMinutes: 15,
      },
    );
  });

  const stock = () => {
    const { availableStock, reservedStock } = products.get('p-001');
    return { availableStock, reservedStock };
  };

  describe('execute', () => {
    it('charges the PENDING transaction with the card token', async () => {
      createPayment.mockResolvedValue(
        paymentResult(TransactionStatus.APPROVED),
      );

      await useCase.execute(buildInput());

      expect(createPayment).toHaveBeenCalledTimes(1);
      const [charged, cardToken] = createPayment.mock.calls[0];
      expect(cardToken).toBe('tok_test_123');
      expect(charged).toEqual(
        expect.objectContaining({
          status: TransactionStatus.PENDING,
          productId: 'p-001',
          quantity: 2,
          totalAmountInCents: 2 * PRICE + BASE_FEE + DELIVERY_FEE,
        }),
      );
    });

    it('approves the transaction, assigns the delivery and sells the stock', async () => {
      createPayment.mockResolvedValue(
        paymentResult(TransactionStatus.APPROVED),
      );

      const { transaction, delivery } = await useCase.execute(buildInput());

      expect(transaction).toEqual(
        expect.objectContaining({
          status: TransactionStatus.APPROVED,
          gatewayTransactionId: 'gw-123',
          cardBrand: 'VISA',
          cardLastFour: '4242',
        }),
      );
      expect(delivery).toEqual(
        expect.objectContaining({
          status: DeliveryStatus.ASSIGNED,
          transactionId: transaction.id,
          city: 'Medellín',
          postalCode: '050021',
        }),
      );
      expect(stock()).toEqual({ availableStock: 8, reservedStock: 0 });
      expect(transactions.records.get(transaction.id)).toEqual({
        transaction,
        delivery,
      });
    });

    it('declines the transaction, cancels the delivery and releases the stock', async () => {
      createPayment.mockResolvedValue(
        paymentResult(TransactionStatus.DECLINED, 'Fondos insuficientes'),
      );

      const { transaction, delivery } = await useCase.execute(buildInput());

      expect(transaction.status).toBe(TransactionStatus.DECLINED);
      expect(transaction.statusMessage).toBe('Fondos insuficientes');
      expect(delivery.status).toBe(DeliveryStatus.CANCELLED);
      expect(stock()).toEqual({ availableStock: 10, reservedStock: 0 });
    });

    it('fails the transaction when the provider reports an error', async () => {
      createPayment.mockResolvedValue(
        paymentResult(TransactionStatus.ERROR, 'Tarjeta inválida'),
      );

      const { transaction, delivery } = await useCase.execute(buildInput());

      expect(transaction.status).toBe(TransactionStatus.ERROR);
      expect(transaction.statusMessage).toBe('Tarjeta inválida');
      expect(transaction.gatewayTransactionId).toBe('gw-123');
      expect(delivery.status).toBe(DeliveryStatus.CANCELLED);
      expect(stock()).toEqual({ availableStock: 10, reservedStock: 0 });
    });

    it.each([
      [TransactionStatus.DECLINED, PAYMENT_DECLINED_MESSAGE],
      [TransactionStatus.ERROR, PAYMENT_FAILED_MESSAGE],
    ])(
      'uses a default message for %s without one from the provider',
      async (status, message) => {
        createPayment.mockResolvedValue(paymentResult(status));

        const { transaction } = await useCase.execute(buildInput());

        expect(transaction.statusMessage).toBe(message);
      },
    );

    it('fails the transaction and releases the stock when the provider does not respond', async () => {
      createPayment.mockRejectedValue(new Error('timeout'));

      const { transaction, delivery } = await useCase.execute(buildInput());

      expect(transaction.status).toBe(TransactionStatus.ERROR);
      expect(transaction.statusMessage).toBe(
        PAYMENT_PROVIDER_UNAVAILABLE_MESSAGE,
      );
      expect(transaction.gatewayTransactionId).toBeUndefined();
      expect(delivery.status).toBe(DeliveryStatus.CANCELLED);
      expect(stock()).toEqual({ availableStock: 10, reservedStock: 0 });
    });

    it('keeps the transaction PENDING with its payment and the stock reserved', async () => {
      createPayment.mockResolvedValue(paymentResult(TransactionStatus.PENDING));

      const { transaction, delivery } = await useCase.execute(buildInput());

      expect(transaction).toEqual(
        expect.objectContaining({
          status: TransactionStatus.PENDING,
          gatewayTransactionId: 'gw-123',
          cardLastFour: '4242',
        }),
      );
      expect(delivery.status).toBe(DeliveryStatus.PENDING);
      expect(stock()).toEqual({ availableStock: 8, reservedStock: 2 });
      expect(transactions.records.get(transaction.id)?.transaction).toBe(
        transaction,
      );
    });

    it('creates a new customer with the email normalized', async () => {
      createPayment.mockResolvedValue(
        paymentResult(TransactionStatus.APPROVED),
      );

      const { transaction } = await useCase.execute(buildInput());

      const customer = customers.customers.get('ana@example.com');
      expect(customer).toEqual(
        expect.objectContaining({
          fullName: 'Ana Gómez',
          phoneNumber: '3001234567',
        }),
      );
      expect(transaction.customerId).toBe(customer?.id);
      expect(transaction.customerEmail).toBe('ana@example.com');
    });

    it('updates the contact of an existing customer and keeps its id', async () => {
      const existing = Customer.create(
        'c-001',
        'ana@example.com',
        'Ana',
        '3000000000',
        createdAt,
      );
      customers.customers.set(existing.email, existing);
      createPayment.mockResolvedValue(
        paymentResult(TransactionStatus.APPROVED),
      );

      const { transaction } = await useCase.execute(buildInput());

      expect(customers.customers.get('ana@example.com')).toEqual(
        expect.objectContaining({
          id: 'c-001',
          fullName: 'Ana Gómez',
          phoneNumber: '3001234567',
          createdAt,
        }),
      );
      expect(transaction.customerId).toBe('c-001');
    });

    it('fails when the product does not exist', async () => {
      await expect(
        useCase.execute(buildInput({ productId: 'p-999' })),
      ).rejects.toThrow(new ProductNotFoundError('p-999'));
      expect(createPayment).not.toHaveBeenCalled();
    });

    it('fails without saving anything when there is not enough stock', async () => {
      await expect(
        useCase.execute(buildInput({ quantity: 11 })),
      ).rejects.toThrow(new InsufficientStockError('p-001', 11, 10));
      expect(customers.customers.size).toBe(0);
      expect(transactions.records.size).toBe(0);
      expect(createPayment).not.toHaveBeenCalled();
    });

    it.each([0, -1, 1.5])(
      'fails without saving anything when the quantity is %p',
      async (quantity) => {
        await expect(useCase.execute(buildInput({ quantity }))).rejects.toThrow(
          new InvalidQuantityError(quantity),
        );
        expect(customers.customers.size).toBe(0);
        expect(transactions.records.size).toBe(0);
      },
    );
  });
});
