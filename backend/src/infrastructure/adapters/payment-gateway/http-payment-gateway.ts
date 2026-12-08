import { Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Transaction } from '../../../domain/entities/transaction';
import { TransactionStatus } from '../../../domain/enums/transaction-status';
import {
  PaymentGateway,
  PaymentResult,
} from '../../../domain/ports/payment-gateway';
import { PaymentGatewayRequestError } from './payment-gateway-request.error';

export type PaymentGatewaySettings = {
  baseUrl: string;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
};

type GatewayResponse<T> = { data: T };

type GatewayMerchant = {
  presigned_acceptance: { acceptance_token: string };
  presigned_personal_data_auth?: { acceptance_token: string };
};

type GatewayTransaction = {
  id: string;
  status: string;
  status_message: string | null;
  payment_method?: { extra?: { brand?: string; last_four?: string } };
};

type GatewayOperation = 'getMerchant' | 'createTransaction' | 'findTransaction';

type GatewayErrorBody = { error?: { type?: unknown } };

type RequestOptions = {
  method?: 'GET' | 'POST';
  body?: object;
  authorized?: boolean;
};

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ERROR_TYPE_LENGTH = 64;
const SINGLE_INSTALLMENT = 1;

const STATUSES: Partial<Record<string, TransactionStatus>> = {
  PENDING: TransactionStatus.PENDING,
  APPROVED: TransactionStatus.APPROVED,
  DECLINED: TransactionStatus.DECLINED,
  VOIDED: TransactionStatus.DECLINED,
  ERROR: TransactionStatus.ERROR,
};

export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(
    private readonly settings: PaymentGatewaySettings,
    private readonly fetchFn: typeof fetch = (input, init) =>
      fetch(input, init),
  ) {}

  async createPayment(
    transaction: Transaction,
    cardToken: string,
  ): Promise<PaymentResult> {
    const merchant = await this.request<GatewayMerchant>(
      'getMerchant',
      `/merchants/${this.settings.publicKey}`,
    );
    const { id: reference, totalAmountInCents, currency } = transaction;
    const created = await this.request<GatewayTransaction>(
      'createTransaction',
      '/transactions',
      {
        method: 'POST',
        authorized: true,
        body: {
          acceptance_token: merchant.presigned_acceptance.acceptance_token,
          accept_personal_auth:
            merchant.presigned_personal_data_auth?.acceptance_token,
          amount_in_cents: totalAmountInCents,
          currency,
          signature: this.sign(reference, totalAmountInCents, currency),
          customer_email: transaction.customerEmail,
          reference,
          payment_method: {
            type: 'CARD',
            token: cardToken,
            installments: SINGLE_INSTALLMENT,
          },
        },
      },
    );
    return toPaymentResult(created);
  }

  async findPayment(gatewayTransactionId: string): Promise<PaymentResult> {
    const found = await this.request<GatewayTransaction>(
      'findTransaction',
      `/transactions/${encodeURIComponent(gatewayTransactionId)}`,
      { authorized: true },
    );
    return toPaymentResult(found);
  }

  private sign(
    reference: string,
    amountInCents: number,
    currency: string,
  ): string {
    return createHash('sha256')
      .update(
        `${reference}${amountInCents}${currency}${this.settings.integritySecret}`,
      )
      .digest('hex');
  }

  /** Logs the operation, never the path (it carries the public key), the body or the keys. */
  private async request<T>(
    operation: GatewayOperation,
    path: string,
    { method = 'GET', body, authorized = false }: RequestOptions = {},
  ): Promise<T> {
    const startedAt = performance.now();
    const elapsed = () => Math.round(performance.now() - startedAt);
    const response = await this.fetchFn(`${this.settings.baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authorized && {
          Authorization: `Bearer ${this.settings.privateKey}`,
        }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).catch((error: unknown) => {
      this.logger.error({
        event: 'payment_gateway_unreachable',
        operation,
        reason: failureName(error),
        durationMs: elapsed(),
      });
      throw error;
    });
    const entry = {
      event: 'payment_gateway_request',
      operation,
      statusCode: response.status,
      durationMs: elapsed(),
    };
    if (!response.ok) {
      this.logger.warn({ ...entry, errorType: await errorTypeOf(response) });
      throw new PaymentGatewayRequestError(operation, response.status);
    }
    this.logger.log(entry);
    const payload = (await response.json()) as GatewayResponse<T>;
    return payload.data;
  }
}

const failureName = (error: unknown): string =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  typeof error.name === 'string'
    ? error.name
    : typeof error;

const errorTypeOf = async (response: Response): Promise<string | undefined> => {
  const body = (await response.json().catch(() => undefined)) as
    GatewayErrorBody | undefined;
  const type = body?.error?.type;
  return typeof type === 'string'
    ? type.slice(0, MAX_ERROR_TYPE_LENGTH)
    : undefined;
};

const toPaymentResult = (transaction: GatewayTransaction): PaymentResult => ({
  gatewayTransactionId: transaction.id,
  status: STATUSES[transaction.status] ?? TransactionStatus.ERROR,
  statusMessage: transaction.status_message ?? undefined,
  cardBrand: transaction.payment_method?.extra?.brand,
  cardLastFour: transaction.payment_method?.extra?.last_four,
});
