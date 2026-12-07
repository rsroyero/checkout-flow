import { Delivery } from '../../domain/entities/delivery';
import { Transaction } from '../../domain/entities/transaction';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import { PaymentGateway } from '../../domain/ports/payment-gateway';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../domain/ports/transaction.repository';
import {
  applyPaymentResult,
  closeTransaction,
} from '../payment/payment-result';

export class GetTransactionUseCase {
  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly paymentGateway: PaymentGateway,
  ) {}

  async execute(transactionId: string): Promise<TransactionWithDelivery> {
    const stored = await this.transactionRepository.findById(transactionId);
    if (!stored) {
      throw new TransactionNotFoundError(transactionId);
    }
    const { transaction, delivery } = stored;
    if (
      transaction.status !== TransactionStatus.PENDING ||
      !transaction.gatewayTransactionId
    ) {
      return stored;
    }
    return this.refresh(
      transaction,
      transaction.gatewayTransactionId,
      delivery,
    );
  }

  private async refresh(
    transaction: Transaction,
    gatewayTransactionId: string,
    delivery: Delivery,
  ): Promise<TransactionWithDelivery> {
    const payment = await this.paymentGateway.findPayment(gatewayTransactionId);
    if (payment.status === TransactionStatus.PENDING) {
      return { transaction, delivery };
    }
    return closeTransaction(
      this.transactionRepository,
      applyPaymentResult(transaction, payment),
      delivery,
    );
  }
}
