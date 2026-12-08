import { Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Customer } from '../../../domain/entities/customer';
import { Product } from '../../../domain/entities/product';
import { Transaction } from '../../../domain/entities/transaction';
import { TransactionStatus } from '../../../domain/enums/transaction-status';
import { HttpPaymentGateway } from './http-payment-gateway';
import { PaymentGatewayRequestError } from './payment-gateway-request.error';

const settings = {
  baseUrl: 'https://gateway.test/v1',
  publicKey: 'pub_test_key',
  privateKey: 'prv_test_key',
  integritySecret: 'test_integrity_secret',
};

const createdAt = new Date('2026-12-06T15:00:00Z');
const transaction = Transaction.create(
  't-001',
  new Product(
    'p-001',
    'Teclado mecánico',
    'Teclado con switches rojos',
    '/images/products/p-001.svg',
    1_200_000,
    'COP',
    10,
    0,
    createdAt,
    createdAt,
  ),
  Customer.create(
    'c-001',
    'ana@example.com',
    'Ana Gómez',
    '3001234567',
    createdAt,
  ),
  2,
  300_000,
  1_000_000,
  createdAt,
);

const merchant = {
  presigned_acceptance: { acceptance_token: 'acceptance-token' },
  presigned_personal_data_auth: { acceptance_token: 'personal-data-token' },
};

const gatewayTransaction = (status: string, statusMessage: string | null) => ({
  id: 'gw-123',
  status,
  status_message: statusMessage,
  payment_method: {
    type: 'CARD',
    extra: { brand: 'VISA', last_four: '4242' },
  },
});

const jsonResponse = (status: number, data: unknown) =>
  new Response(JSON.stringify({ data }), { status });

const requestBody = (init: RequestInit | undefined): unknown =>
  typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;

describe('HttpPaymentGateway', () => {
  const fetchFn: jest.MockedFunction<typeof fetch> = jest.fn();
  const gateway = new HttpPaymentGateway(settings, fetchFn);

  beforeEach(() => fetchFn.mockReset());

  describe('createPayment', () => {
    beforeEach(() => {
      fetchFn
        .mockResolvedValueOnce(jsonResponse(200, merchant))
        .mockResolvedValueOnce(
          jsonResponse(201, gatewayTransaction('PENDING', null)),
        );
    });

    it('reads the acceptance tokens of the merchant with the public key', async () => {
      await gateway.createPayment(transaction, 'tok_test_123');

      const [url, init] = fetchFn.mock.calls[0];
      expect(url).toBe('https://gateway.test/v1/merchants/pub_test_key');
      expect(init?.method).toBe('GET');
      expect(init?.headers).not.toHaveProperty('Authorization');
    });

    it('creates the card payment signed with the integrity secret', async () => {
      await gateway.createPayment(transaction, 'tok_test_123');

      const [url, init] = fetchFn.mock.calls[1];
      const amount = transaction.totalAmountInCents;
      expect(url).toBe('https://gateway.test/v1/transactions');
      expect(init?.method).toBe('POST');
      expect(init?.headers).toHaveProperty(
        'Authorization',
        'Bearer prv_test_key',
      );
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(requestBody(init)).toEqual({
        acceptance_token: 'acceptance-token',
        accept_personal_auth: 'personal-data-token',
        amount_in_cents: amount,
        currency: 'COP',
        signature: createHash('sha256')
          .update(`t-001${amount}COPtest_integrity_secret`)
          .digest('hex'),
        customer_email: 'ana@example.com',
        reference: 't-001',
        payment_method: {
          type: 'CARD',
          token: 'tok_test_123',
          installments: 1,
        },
      });
    });

    it('returns the payment with the card brand and last four digits', async () => {
      await expect(
        gateway.createPayment(transaction, 'tok_test_123'),
      ).resolves.toEqual({
        gatewayTransactionId: 'gw-123',
        status: TransactionStatus.PENDING,
        statusMessage: undefined,
        cardBrand: 'VISA',
        cardLastFour: '4242',
      });
    });
  });

  it('omits the personal data acceptance when the merchant does not require it', async () => {
    fetchFn
      .mockResolvedValueOnce(
        jsonResponse(200, {
          presigned_acceptance: merchant.presigned_acceptance,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(201, gatewayTransaction('PENDING', null)),
      );

    await gateway.createPayment(transaction, 'tok_test_123');

    expect(requestBody(fetchFn.mock.calls[1][1])).not.toHaveProperty(
      'accept_personal_auth',
    );
  });

  describe('findPayment', () => {
    it('reads the payment with the private key', async () => {
      fetchFn.mockResolvedValueOnce(
        jsonResponse(200, gatewayTransaction('APPROVED', null)),
      );

      const result = await gateway.findPayment('gw-123');

      const [url, init] = fetchFn.mock.calls[0];
      expect(url).toBe('https://gateway.test/v1/transactions/gw-123');
      expect(init?.headers).toHaveProperty(
        'Authorization',
        'Bearer prv_test_key',
      );
      expect(result.status).toBe(TransactionStatus.APPROVED);
    });

    it.each([
      ['PENDING', TransactionStatus.PENDING],
      ['APPROVED', TransactionStatus.APPROVED],
      ['DECLINED', TransactionStatus.DECLINED],
      ['VOIDED', TransactionStatus.DECLINED],
      ['ERROR', TransactionStatus.ERROR],
      ['UNKNOWN', TransactionStatus.ERROR],
    ])('maps the provider status %s to %s', async (status, expected) => {
      fetchFn.mockResolvedValueOnce(
        jsonResponse(200, gatewayTransaction(status, null)),
      );

      await expect(gateway.findPayment('gw-123')).resolves.toHaveProperty(
        'status',
        expected,
      );
    });

    it('keeps the status message of the provider', async () => {
      fetchFn.mockResolvedValueOnce(
        jsonResponse(
          200,
          gatewayTransaction('DECLINED', 'Fondos insuficientes'),
        ),
      );

      await expect(gateway.findPayment('gw-123')).resolves.toHaveProperty(
        'statusMessage',
        'Fondos insuficientes',
      );
    });

    it('works when the provider sends no card data', async () => {
      fetchFn.mockResolvedValueOnce(
        jsonResponse(200, {
          id: 'gw-123',
          status: 'ERROR',
          status_message: null,
        }),
      );

      await expect(gateway.findPayment('gw-123')).resolves.toEqual({
        gatewayTransactionId: 'gw-123',
        status: TransactionStatus.ERROR,
        statusMessage: undefined,
        cardBrand: undefined,
        cardLastFour: undefined,
      });
    });

    it('encodes the id in the path', async () => {
      fetchFn.mockResolvedValueOnce(
        jsonResponse(200, gatewayTransaction('PENDING', null)),
      );

      await gateway.findPayment('gw/../123');

      expect(fetchFn.mock.calls[0][0]).toBe(
        'https://gateway.test/v1/transactions/gw%2F..%2F123',
      );
    });
  });

  describe('errors', () => {
    it('fails when the provider answers with an error status', async () => {
      fetchFn.mockResolvedValueOnce(jsonResponse(404, null));

      await expect(gateway.findPayment('gw-404')).rejects.toThrow(
        new PaymentGatewayRequestError('findTransaction', 404),
      );
    });

    it('propagates network failures', async () => {
      fetchFn.mockRejectedValueOnce(new TypeError('fetch failed'));

      await expect(gateway.findPayment('gw-123')).rejects.toThrow(
        'fetch failed',
      );
    });

    it('uses the global fetch when none is given', async () => {
      const globalFetch = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(
          jsonResponse(200, gatewayTransaction('APPROVED', null)),
        );

      await new HttpPaymentGateway(settings).findPayment('gw-123');

      expect(globalFetch).toHaveBeenCalledWith(
        'https://gateway.test/v1/transactions/gw-123',
        expect.objectContaining({ method: 'GET' }),
      );
      globalFetch.mockRestore();
    });

    it('names the operation, not the path, in the error message', () => {
      expect(new PaymentGatewayRequestError('getMerchant', 401).message).toBe(
        'Payment gateway getMerchant failed with HTTP 401',
      );
    });

    it('names the error after its class', () => {
      expect(
        new PaymentGatewayRequestError('createTransaction', 500).name,
      ).toBe('PaymentGatewayRequestError');
    });
  });
  describe('logs', () => {
    const log = jest.spyOn(Logger.prototype, 'log');
    const warn = jest.spyOn(Logger.prototype, 'warn');
    const error = jest.spyOn(Logger.prototype, 'error');

    beforeEach(() => {
      for (const spy of [log, warn, error]) {
        spy.mockReset().mockImplementation(() => undefined);
      }
    });

    afterAll(() => {
      log.mockRestore();
      warn.mockRestore();
      error.mockRestore();
    });

    const allLogs = () =>
      JSON.stringify([log.mock.calls, warn.mock.calls, error.mock.calls]);

    it('logs each call with its operation, status and duration', async () => {
      fetchFn
        .mockResolvedValueOnce(jsonResponse(200, merchant))
        .mockResolvedValueOnce(
          jsonResponse(201, gatewayTransaction('APPROVED', null)),
        );

      await gateway.createPayment(transaction, 'tok_test_123');

      expect(log.mock.calls).toEqual([
        [
          {
            event: 'payment_gateway_request',
            operation: 'getMerchant',
            statusCode: 200,
            durationMs: expect.any(Number) as number,
          },
        ],
        [
          {
            event: 'payment_gateway_request',
            operation: 'createTransaction',
            statusCode: 201,
            durationMs: expect.any(Number) as number,
          },
        ],
      ]);
    });

    it('never logs the keys, the card token, the signature or the customer email', async () => {
      fetchFn
        .mockResolvedValueOnce(jsonResponse(200, merchant))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ error: { type: 'INPUT_VALIDATION_ERROR' } }),
            { status: 422 },
          ),
        );

      await expect(
        gateway.createPayment(transaction, 'tok_test_123'),
      ).rejects.toThrow(PaymentGatewayRequestError);

      const logs = allLogs();
      for (const secret of [
        'pub_test_key',
        'prv_test_key',
        'test_integrity_secret',
        'tok_test_123',
        'ana@example.com',
      ]) {
        expect(logs).not.toContain(secret);
      }
    });

    it('logs an error answer as a warning with the error type of the provider', async () => {
      fetchFn.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { type: 'INPUT_VALIDATION_ERROR' } }),
          { status: 422 },
        ),
      );

      await expect(gateway.findPayment('gw-123')).rejects.toThrow(
        new PaymentGatewayRequestError('findTransaction', 422),
      );

      expect(warn).toHaveBeenCalledWith({
        event: 'payment_gateway_request',
        operation: 'findTransaction',
        statusCode: 422,
        durationMs: expect.any(Number) as number,
        errorType: 'INPUT_VALIDATION_ERROR',
      });
    });

    it.each([
      ['a body that is not JSON', new Response('<html>', { status: 503 })],
      [
        'an error type that is not text',
        new Response('{"error":{"type":42}}', { status: 500 }),
      ],
    ])('logs no error type for %s', async (_case, response) => {
      fetchFn.mockResolvedValueOnce(response);

      await expect(gateway.findPayment('gw-123')).rejects.toThrow(
        PaymentGatewayRequestError,
      );

      expect(warn).toHaveBeenCalledWith(
        expect.objectContaining({ errorType: undefined }),
      );
    });

    it('cuts a long error type', async () => {
      fetchFn.mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { type: 'X'.repeat(500) } }), {
          status: 400,
        }),
      );

      await expect(gateway.findPayment('gw-123')).rejects.toThrow(
        PaymentGatewayRequestError,
      );

      expect(warn).toHaveBeenCalledWith(
        expect.objectContaining({ errorType: 'X'.repeat(64) }),
      );
    });

    it.each([
      ['TimeoutError', new DOMException('timed out', 'TimeoutError')],
      ['TypeError', new TypeError('fetch failed')],
      ['string', 'offline'],
      ['object', { code: 'ECONNRESET' }],
      ['object', { name: 42 }],
    ])(
      'logs an unreachable provider with the reason %s',
      async (reason, failure) => {
        fetchFn.mockRejectedValueOnce(failure);

        await expect(gateway.findPayment('gw-123')).rejects.toBe(failure);

        expect(error).toHaveBeenCalledWith({
          event: 'payment_gateway_unreachable',
          operation: 'findTransaction',
          reason,
          durationMs: expect.any(Number) as number,
        });
      },
    );
  });
});
