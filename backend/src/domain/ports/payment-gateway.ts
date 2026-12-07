import { Transaction } from '../entities/transaction';
import { TransactionStatus } from '../enums/transaction-status';

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');

export type PaymentResult = {
  gatewayTransactionId: string;
  status: TransactionStatus;
  statusMessage?: string;
  cardBrand?: string;
  cardLastFour?: string;
};

export interface PaymentGateway {
  createPayment(
    transaction: Transaction,
    cardToken: string,
  ): Promise<PaymentResult>;
  findPayment(gatewayTransactionId: string): Promise<PaymentResult>;
}
