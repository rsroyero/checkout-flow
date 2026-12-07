import { DomainError } from './domain-error';

export class TransactionNotFoundError extends DomainError {
  constructor(readonly transactionId: string) {
    super(`Transaction ${transactionId} does not exist`);
  }
}
