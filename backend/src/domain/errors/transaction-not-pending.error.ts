import { TransactionStatus } from '../enums/transaction-status';
import { DomainError } from './domain-error';

export class TransactionNotPendingError extends DomainError {
  constructor(
    readonly transactionId: string,
    readonly status: TransactionStatus,
  ) {
    super(`Transaction ${transactionId} is ${status}, not PENDING`);
  }
}
