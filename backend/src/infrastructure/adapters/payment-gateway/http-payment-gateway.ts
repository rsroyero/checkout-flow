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

type RequestOptions = {
  method?: 'GET' | 'POST';
  body?: object;
  authorized?: boolean;
};

const REQUEST_TIMEOUT_MS = 10_000;
const SINGLE_INSTALLMENT = 1;

const STATUSES: Partial<Record<string, TransactionStatus>> = {
  PENDING: TransactionStatus.PENDING,
  APPROVED: TransactionStatus.APPROVED,
  DECLINED: TransactionStatus.DECLINED,
  VOIDED: TransactionStatus.DECLINED,
  ERROR: TransactionStatus.ERROR,
};

export class HttpPaymentGateway implements PaymentGateway {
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
      `/merchants/${this.settings.publicKey}`,
    );
    const { id: reference, totalAmountInCents, currency } = transaction;
    const created = await this.request<GatewayTransaction>('/transactions', {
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
    });
    return toPaymentResult(created);
  }

  async findPayment(gatewayTransactionId: string): Promise<PaymentResult> {
    const found = await this.request<GatewayTransaction>(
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

  private async request<T>(
    path: string,
    { method = 'GET', body, authorized = false }: RequestOptions = {},
  ): Promise<T> {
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
    });
    if (!response.ok) {
      throw new PaymentGatewayRequestError(path, response.status);
    }
    const payload = (await response.json()) as GatewayResponse<T>;
    return payload.data;
  }
}

const toPaymentResult = (transaction: GatewayTransaction): PaymentResult => ({
  gatewayTransactionId: transaction.id,
  status: STATUSES[transaction.status] ?? TransactionStatus.ERROR,
  statusMessage: transaction.status_message ?? undefined,
  cardBrand: transaction.payment_method?.extra?.brand,
  cardLastFour: transaction.payment_method?.extra?.last_four,
});
