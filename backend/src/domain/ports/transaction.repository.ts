import { Delivery } from '../entities/delivery';
import { Transaction } from '../entities/transaction';

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');

export type TransactionWithDelivery = {
  transaction: Transaction;
  delivery: Delivery;
};

export interface TransactionRepository {
  /** Reserves the stock atomically. Throws InsufficientStockError. */
  create(transaction: Transaction, delivery: Delivery): Promise<void>;

  /** Confirms or releases the stock atomically. Throws TransactionNotPendingError. */
  close(transaction: Transaction, delivery: Delivery): Promise<void>;

  /** Keeps the stock unchanged. Throws TransactionNotPendingError. */
  savePayment(transaction: Transaction): Promise<void>;

  findById(id: string): Promise<TransactionWithDelivery | null>;
  findExpiredPending(now: Date): Promise<TransactionWithDelivery[]>;
}
