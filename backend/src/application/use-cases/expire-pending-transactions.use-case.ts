import { Transaction } from '../../domain/entities/transaction';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { PaymentGateway } from '../../domain/ports/payment-gateway';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../domain/ports/transaction.repository';
import { applyPaymentResult, settleDelivery } from '../payment/payment-result';

export const RESERVATION_EXPIRED_MESSAGE = 'Reservation expired';

export type ExpirationResult = {
  closed: TransactionWithDelivery[];
  failedTransactionIds: string[];
};

export class ExpirePendingTransactionsUseCase {
  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly paymentGateway: PaymentGateway,
  ) {}

  async execute(now: Date = new Date()): Promise<ExpirationResult> {
    const expired = await this.transactionRepository.findExpiredPending(now);
    const outcomes = await Promise.allSettled(
      expired.map((record) => this.expire(record)),
    );

    return {
      closed: outcomes.flatMap((outcome) =>
        outcome.status === 'fulfilled' && outcome.value ? [outcome.value] : [],
      ),
      failedTransactionIds: expired
        .filter((_, index) => outcomes[index].status === 'rejected')
        .map(({ transaction }) => transaction.id),
    };
  }

  private async expire({
    transaction,
    delivery,
  }: TransactionWithDelivery): Promise<TransactionWithDelivery | null> {
    const resolved = await this.resolve(transaction);
    if (resolved.status === TransactionStatus.PENDING) {
      return null;
    }
    const settledDelivery = settleDelivery(resolved, delivery);
    await this.transactionRepository.close(resolved, settledDelivery);
    return { transaction: resolved, delivery: settledDelivery };
  }

  private async resolve(transaction: Transaction): Promise<Transaction> {
    if (!transaction.gatewayTransactionId) {
      return transaction.fail(RESERVATION_EXPIRED_MESSAGE);
    }
    const payment = await this.paymentGateway.findPayment(
      transaction.gatewayTransactionId,
    );
    return applyPaymentResult(transaction, payment);
  }
}
