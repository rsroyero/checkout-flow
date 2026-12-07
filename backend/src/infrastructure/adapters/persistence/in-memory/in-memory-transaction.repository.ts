import { Delivery } from '../../../../domain/entities/delivery';
import { Transaction } from '../../../../domain/entities/transaction';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { TransactionNotFoundError } from '../../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../../domain/errors/transaction-not-pending.error';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../../../domain/ports/transaction.repository';
import { InMemoryProductRepository } from './in-memory-product.repository';

export class InMemoryTransactionRepository implements TransactionRepository {
  private readonly records = new Map<string, TransactionWithDelivery>();

  constructor(private readonly productRepository: InMemoryProductRepository) {}

  create(transaction: Transaction, delivery: Delivery): Promise<void> {
    return runAsync(() => {
      const product = this.productRepository.get(transaction.productId);
      this.productRepository.replace(product.reserve(transaction.quantity));
      this.records.set(transaction.id, { transaction, delivery });
    });
  }

  close(transaction: Transaction, delivery: Delivery): Promise<void> {
    return runAsync(() => {
      this.getPending(transaction.id);
      const product = this.productRepository.get(transaction.productId);
      this.productRepository.replace(product.closeReservation(transaction));
      this.records.set(transaction.id, { transaction, delivery });
    });
  }

  savePayment(transaction: Transaction): Promise<void> {
    return runAsync(() => {
      const { delivery } = this.getPending(transaction.id);
      this.records.set(transaction.id, { transaction, delivery });
    });
  }

  findById(id: string): Promise<TransactionWithDelivery | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }

  findExpiredPending(now: Date): Promise<TransactionWithDelivery[]> {
    return Promise.resolve(
      [...this.records.values()].filter(
        ({ transaction }) =>
          transaction.status === TransactionStatus.PENDING &&
          transaction.expiresAt <= now,
      ),
    );
  }

  private getPending(id: string): TransactionWithDelivery {
    const stored = this.records.get(id);
    if (!stored) {
      throw new TransactionNotFoundError(id);
    }
    if (stored.transaction.status !== TransactionStatus.PENDING) {
      throw new TransactionNotPendingError(id, stored.transaction.status);
    }
    return stored;
  }
}

const runAsync = (operation: () => void): Promise<void> =>
  Promise.resolve().then(operation);
