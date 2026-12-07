import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  TransactWriteCommandInput,
} from '@aws-sdk/lib-dynamodb';
import { Delivery } from '../../../../domain/entities/delivery';
import { Transaction } from '../../../../domain/entities/transaction';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { InsufficientStockError } from '../../../../domain/errors/insufficient-stock.error';
import { TransactionNotFoundError } from '../../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../../domain/errors/transaction-not-pending.error';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../../../domain/ports/transaction.repository';
import { DynamoDbTables } from './dynamodb-tables';
import {
  DeliveryItem,
  RecordType,
  TransactionItem,
  toDelivery,
  toDeliveryItem,
  toTransaction,
  toTransactionItem,
} from './transaction.items';

type WriteItem = NonNullable<
  TransactWriteCommandInput['TransactItems']
>[number];

const PRODUCT_WRITE = 0;
const TRANSACTION_WRITE = 1;
const CONDITION_FAILED = 'ConditionalCheckFailed';
const IS_PENDING = '#status = :pending';
const PENDING_VALUES = {
  ExpressionAttributeNames: { '#status': 'status' },
  ExpressionAttributeValues: { ':pending': TransactionStatus.PENDING },
};

export class DynamoDbTransactionRepository implements TransactionRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tables: DynamoDbTables,
  ) {}

  create(transaction: Transaction, delivery: Delivery): Promise<void> {
    return this.writeWithStock(transaction, [
      {
        Put: {
          TableName: this.tables.transactions,
          Item: toTransactionItem(transaction),
        },
      },
      {
        Put: {
          TableName: this.tables.transactions,
          Item: toDeliveryItem(delivery),
        },
      },
    ]);
  }

  close(transaction: Transaction, delivery: Delivery): Promise<void> {
    return this.writeWithStock(transaction, [
      {
        Put: {
          TableName: this.tables.transactions,
          Item: toTransactionItem(transaction),
          ConditionExpression: IS_PENDING,
          ...PENDING_VALUES,
        },
      },
      {
        Put: {
          TableName: this.tables.transactions,
          Item: toDeliveryItem(delivery),
        },
      },
    ]);
  }

  async savePayment(transaction: Transaction): Promise<void> {
    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tables.transactions,
          Item: toTransactionItem(transaction),
          ConditionExpression: IS_PENDING,
          ...PENDING_VALUES,
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        throw await this.notPendingError(transaction.id);
      }
      throw error;
    }
  }

  async findById(id: string): Promise<TransactionWithDelivery | null> {
    const { Items = [] } = await this.client.send(
      new QueryCommand({
        TableName: this.tables.transactions,
        KeyConditionExpression: 'transactionId = :id',
        ExpressionAttributeValues: { ':id': id },
      }),
    );
    const transaction = Items.find(
      (item) => item.recordType === RecordType.TRANSACTION,
    );
    const delivery = Items.find(
      (item) => item.recordType === RecordType.DELIVERY,
    );
    if (!transaction || !delivery) {
      return null;
    }
    return {
      transaction: toTransaction(transaction as TransactionItem),
      delivery: toDelivery(delivery as DeliveryItem),
    };
  }

  private async writeWithStock(
    transaction: Transaction,
    writes: WriteItem[],
  ): Promise<void> {
    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: [this.stockUpdate(transaction), ...writes],
        }),
      );
    } catch (error) {
      throw await this.toDomainError(error, transaction);
    }
  }

  /** The condition keeps both counters from going below zero, so two purchases never take the same unit. */
  private stockUpdate(transaction: Transaction): WriteItem {
    const { available, reserved } = transaction.stockChange();
    return {
      Update: {
        TableName: this.tables.products,
        Key: { productId: transaction.productId },
        UpdateExpression:
          'SET availableStock = availableStock + :available, reservedStock = reservedStock + :reserved, updatedAt = :updatedAt',
        ConditionExpression:
          'availableStock >= :minAvailable AND reservedStock >= :minReserved',
        ExpressionAttributeValues: {
          ':available': available,
          ':reserved': reserved,
          ':updatedAt': transaction.updatedAt.toISOString(),
          ':minAvailable': Math.max(0, -available),
          ':minReserved': Math.max(0, -reserved),
        },
      },
    };
  }

  private async toDomainError(
    error: unknown,
    transaction: Transaction,
  ): Promise<unknown> {
    if (!(error instanceof TransactionCanceledException)) {
      return error;
    }
    const codes = (error.CancellationReasons ?? []).map(
      (reason) => reason.Code,
    );
    if (codes[TRANSACTION_WRITE] === CONDITION_FAILED) {
      return this.notPendingError(transaction.id);
    }
    if (
      codes[PRODUCT_WRITE] === CONDITION_FAILED &&
      transaction.status === TransactionStatus.PENDING
    ) {
      return new InsufficientStockError(
        transaction.productId,
        transaction.quantity,
      );
    }
    return error;
  }

  private async notPendingError(id: string): Promise<Error> {
    const stored = await this.findById(id);
    return stored
      ? new TransactionNotPendingError(id, stored.transaction.status)
      : new TransactionNotFoundError(id);
  }
}
