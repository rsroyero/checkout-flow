import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './app.module';
import { TransactionStatus } from './domain/enums/transaction-status';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
  PaymentResult,
} from './domain/ports/payment-gateway';
import { AppConfig } from './infrastructure/config/app-config';
import { PaymentGatewayRequestError } from './infrastructure/adapters/payment-gateway/payment-gateway-request.error';
import { configureApp } from './infrastructure/adapters/http/configure-app';

type TransactionBody = {
  id: string;
  status: string;
  statusMessage?: string;
  delivery: { status: string };
};

const bodyOf = <T>(response: { body: unknown }): T => response.body as T;

const config: AppConfig = {
  port: 0,
  corsOrigin: 'http://localhost:5173',
  persistence: { type: 'memory' },
  checkout: {
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
  },
  paymentGateway: {
    baseUrl: 'https://gateway.test/v1',
    publicKey: 'pub_test',
    privateKey: 'prv_test',
    integritySecret: 'integrity_test',
  },
};

const payment = (
  status: TransactionStatus,
  statusMessage?: string,
): PaymentResult => ({
  gatewayTransactionId: 'gw-123',
  status,
  statusMessage,
  cardBrand: 'VISA',
  cardLastFour: '4242',
});

const purchase = (overrides: Record<string, unknown> = {}) => ({
  productId: 'mechanical-keyboard',
  quantity: 2,
  cardToken: 'tok_test_123',
  customer: {
    email: 'ana@example.com',
    fullName: 'Ana Gómez',
    phoneNumber: '3001234567',
  },
  delivery: {
    addressLine: 'Calle 10 # 20-30',
    city: 'Medellín',
    region: 'Antioquia',
  },
  ...overrides,
});

describe('HTTP API', () => {
  const createPayment: jest.MockedFunction<PaymentGateway['createPayment']> =
    jest.fn();
  const findPayment: jest.MockedFunction<PaymentGateway['findPayment']> =
    jest.fn();
  let app: INestApplication<App>;

  const api = () => request(app.getHttpServer());
  const availableStock = async (productId: string): Promise<number> =>
    bodyOf<{ availableStock: number }>(
      await api().get(`/products/${productId}`),
    ).availableStock;

  const createPending = async (): Promise<string> => {
    createPayment.mockResolvedValue(payment(TransactionStatus.PENDING));
    const response = await api()
      .post('/transactions')
      .send(purchase())
      .expect(201);
    return bodyOf<TransactionBody>(response).id;
  };

  beforeEach(async () => {
    createPayment.mockReset();
    findPayment.mockReset();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register(config)],
    })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue({ createPayment, findPayment })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app, config);
    await app.init();
  });

  afterEach(() => app.close());

  describe('GET /products', () => {
    it('lists the seeded products without internal stock data', async () => {
      const response = await api().get('/products').expect(200);

      const [first] = bodyOf<object[]>(response);
      expect(response.body).toHaveLength(3);
      expect(first).toMatchObject({
        id: 'mechanical-keyboard',
        name: 'Teclado mecánico',
        imageUrl: '/images/products/mechanical-keyboard.svg',
        priceInCents: 18_990_000,
        currency: 'COP',
        availableStock: 10,
      });
      expect(first).not.toHaveProperty('reservedStock');
    });
  });

  describe('GET /products/:id', () => {
    it('returns 404 when the product does not exist', async () => {
      await api().get('/products/missing').expect(404, {
        statusCode: 404,
        error: 'ProductNotFoundError',
        message: 'Product missing does not exist',
      });
    });
  });

  describe('GET /fees', () => {
    it('returns the base fee and the delivery fee', async () => {
      await api().get('/fees').expect(200, {
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_000_000,
      });
    });
  });

  describe('POST /transactions', () => {
    it('creates an approved transaction, assigns the delivery and sells the stock', async () => {
      createPayment.mockResolvedValue(payment(TransactionStatus.APPROVED));

      const response = await api()
        .post('/transactions')
        .send(purchase())
        .expect(201);

      expect(response.body).toMatchObject({
        status: TransactionStatus.APPROVED,
        quantity: 2,
        productAmountInCents: 37_980_000,
        totalAmountInCents: 37_980_000 + 300_000 + 1_000_000,
        cardBrand: 'VISA',
        cardLastFour: '4242',
        delivery: { status: 'ASSIGNED', city: 'Medellín' },
      });
      expect(response.body).not.toHaveProperty('customerEmail');
      expect(createPayment).toHaveBeenCalledWith(
        expect.objectContaining({ customerEmail: 'ana@example.com' }),
        'tok_test_123',
      );
      expect(await availableStock('mechanical-keyboard')).toBe(8);
    });

    it('returns the declined transaction and keeps the stock', async () => {
      createPayment.mockResolvedValue(
        payment(TransactionStatus.DECLINED, 'Fondos insuficientes'),
      );

      const response = await api()
        .post('/transactions')
        .send(purchase())
        .expect(201);

      const body = bodyOf<TransactionBody>(response);
      expect(body.status).toBe(TransactionStatus.DECLINED);
      expect(body.statusMessage).toBe('Fondos insuficientes');
      expect(body.delivery.status).toBe('CANCELLED');
      expect(await availableStock('mechanical-keyboard')).toBe(10);
    });

    it.each([
      ['a missing customer', { customer: undefined }],
      ['a quantity of 0', { quantity: 0 }],
      ['more units than allowed per purchase', { quantity: 11 }],
      [
        'an invalid email',
        { customer: { ...purchase().customer, email: 'ana' } },
      ],
      ['an empty card token', { cardToken: '' }],
      ['an unknown field', { price: 1 }],
    ])('returns 400 for %s', async (_, overrides) => {
      const response = await api()
        .post('/transactions')
        .send(purchase(overrides))
        .expect(400);

      expect(bodyOf<{ message: unknown }>(response).message).toEqual(
        expect.any(Array),
      );
      expect(createPayment).not.toHaveBeenCalled();
    });

    it('returns 404 when the product does not exist', async () => {
      await api()
        .post('/transactions')
        .send(purchase({ productId: 'missing' }))
        .expect(404);
    });

    it('returns 409 when there is not enough stock', async () => {
      const response = await api()
        .post('/transactions')
        .send(
          purchase({ productId: 'noise-cancelling-headphones', quantity: 9 }),
        )
        .expect(409);

      expect(bodyOf<{ error: string }>(response).error).toBe(
        'InsufficientStockError',
      );
    });
  });

  describe('GET /transactions/:id', () => {
    it('updates a PENDING transaction with the result of the provider', async () => {
      const id = await createPending();
      findPayment.mockResolvedValue(payment(TransactionStatus.APPROVED));

      const response = await api().get(`/transactions/${id}`).expect(200);

      const body = bodyOf<TransactionBody>(response);
      expect(body.status).toBe(TransactionStatus.APPROVED);
      expect(body.delivery.status).toBe('ASSIGNED');
      expect(findPayment).toHaveBeenCalledWith('gw-123');
    });

    it('returns 502 when the provider fails', async () => {
      const id = await createPending();
      findPayment.mockRejectedValue(
        new PaymentGatewayRequestError('findTransaction', 503),
      );

      await api().get(`/transactions/${id}`).expect(502, {
        statusCode: 502,
        error: 'PaymentProviderError',
        message: 'Payment provider unavailable',
      });
    });

    it('returns 500 without details for unexpected errors', async () => {
      const id = await createPending();
      findPayment.mockRejectedValue(new Error('database password leaked'));

      await api().get(`/transactions/${id}`).expect(500, {
        statusCode: 500,
        error: 'InternalServerError',
        message: 'Internal server error',
      });
    });

    it('returns 400 when the id is not a UUID', async () => {
      await api().get('/transactions/not-a-uuid').expect(400);
    });

    it('returns 404 when the transaction does not exist', async () => {
      await api()
        .get('/transactions/7f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d')
        .expect(404);
    });
  });

  describe('security and documentation', () => {
    it('sends security headers', async () => {
      const response = await api().get('/products');

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['strict-transport-security']).toBeDefined();
      expect(response.headers).not.toHaveProperty('x-powered-by');
    });

    it('allows requests only from the frontend origin', async () => {
      const allowed = await api()
        .get('/products')
        .set('Origin', 'http://localhost:5173');
      const other = await api()
        .get('/products')
        .set('Origin', 'https://evil.example');

      expect(allowed.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173',
      );
      expect(other.headers['access-control-allow-origin']).not.toBe(
        'https://evil.example',
      );
    });

    it('publishes the Swagger documentation', async () => {
      const response = await api().get('/docs-json').expect(200);

      expect(Object.keys(bodyOf<{ paths: object }>(response).paths)).toEqual(
        expect.arrayContaining([
          '/products',
          '/products/{id}',
          '/transactions',
          '/transactions/{id}',
          '/fees',
        ]),
      );
    });
  });
  describe('logs', () => {
    const log = jest.spyOn(Logger.prototype, 'log');
    const error = jest.spyOn(Logger.prototype, 'error');

    beforeEach(() => {
      log.mockReset().mockImplementation(() => undefined);
      error.mockReset().mockImplementation(() => undefined);
    });

    afterAll(() => {
      log.mockRestore();
      error.mockRestore();
    });

    it('returns the request id in a header', async () => {
      const response = await api().get('/fees').expect(200);

      expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('logs the created transaction without the personal data or the card token', async () => {
      createPayment.mockResolvedValue(payment(TransactionStatus.APPROVED));

      const { id } = bodyOf<TransactionBody>(
        await api().post('/transactions').send(purchase()).expect(201),
      );

      expect(log).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'transaction_created',
          transactionId: id,
          status: 'APPROVED',
          productId: 'mechanical-keyboard',
          quantity: 2,
        }),
      );
      const logs = JSON.stringify(log.mock.calls);
      for (const personal of [
        'ana@example.com',
        'Ana Gómez',
        '3001234567',
        'Calle 10',
        'tok_test_123',
      ]) {
        expect(logs).not.toContain(personal);
      }
    });

    it('logs the status of a checked transaction', async () => {
      createPayment.mockResolvedValue(
        payment(TransactionStatus.DECLINED, 'Fondos insuficientes'),
      );
      const { id } = bodyOf<TransactionBody>(
        await api().post('/transactions').send(purchase()),
      );

      await api().get(`/transactions/${id}`).expect(200);

      expect(log).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'transaction_checked',
          transactionId: id,
          status: 'DECLINED',
          statusMessage: 'Fondos insuficientes',
        }),
      );
    });

    it('logs an unexpected error with its stack but answers without details', async () => {
      const id = await createPending();
      findPayment.mockRejectedValue(new Error('database exploded'));

      await api().get(`/transactions/${id}`).expect(500);

      expect(error).toHaveBeenCalledWith(
        {
          event: 'unexpected_error',
          error: 'Error',
          message: 'database exploded',
        },
        expect.stringContaining('database exploded'),
      );
    });

    it('logs something thrown that is not an error', async () => {
      const id = await createPending();
      findPayment.mockRejectedValue('boom');

      await api().get(`/transactions/${id}`).expect(500);

      expect(error).toHaveBeenCalledWith(
        { event: 'unexpected_error', error: 'string', message: undefined },
        undefined,
      );
    });
  });
});
