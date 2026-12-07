import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  TransactWriteCommandInput,
  paginateQuery,
} from '@aws-sdk/lib-dynamodb';
import { Delivery } from '../../../../domain/entities/delivery';
import { Product } from '../../../../domain/entities/product';
import { Transaction } from '../../../../domain/entities/transaction';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { ProductNotFoundError } from '../../../../domain/errors/product-not-found.error';
import { TransactionNotFoundError } from '../../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../../domain/errors/transaction-not-pending.error';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../../../domain/ports/transaction.repository';
import { DynamoDbTables, PENDING_EXPIRATION_INDEX } from './dynamodb-tables';
import { ProductItem, toProduct } from './product.item';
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

const MAX_STOCK_WRITE_ATTEMPTS = 3;
const PRODUCT_WRITE = 0;
const TRANSACTION_WRITE = 1;
const RETRYABLE_PRODUCT_CODES = [
  'ConditionalCheckFailed',
  'TransactionConflict',
];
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
    return this.writeWithStock(transaction, (product) => [
      this.stockUpdate(product, product.reserve(transaction.quantity)),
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
    return this.writeWithStock(transaction, (product) => [
      this.stockUpdate(product, product.closeReservation(transaction)),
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

  async findExpiredPending(now: Date): Promise<TransactionWithDelivery[]> {
    const ids: string[] = [];
    const pages = paginateQuery(
      { client: this.client },
      {
        TableName: this.tables.transactions,
        IndexName: PENDING_EXPIRATION_INDEX,
        KeyConditionExpression:
          'pendingStatus = :pending AND expiresAt <= :now',
        ExpressionAttributeValues: {
          ':pending': TransactionStatus.PENDING,
          ':now': now.toISOString(),
        },
      },
    );
    for await (const page of pages) {
      const items = (page.Items ?? []) as Pick<
        TransactionItem,
        'transactionId'
      >[];
      ids.push(...items.map((item) => item.transactionId));
    }
    const found = await Promise.all(ids.map((id) => this.findById(id)));
    return found.filter((record) => record !== null);
  }

  /** Optimistic concurrency: the write applies only if the stock did not change since it was read; otherwise it is read and computed again. */
  private async writeWithStock(
    transaction: Transaction,
    buildWrites: (product: Product) => WriteItem[],
  ): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      const product = await this.getProduct(transaction.productId);
      try {
        await this.client.send(
          new TransactWriteCommand({ TransactItems: buildWrites(product) }),
        );
        return;
      } catch (error) {
        if (!(error instanceof TransactionCanceledException)) {
          throw error;
        }
        const codes = (error.CancellationReasons ?? []).map(
          (reason) => reason.Code,
        );
        if (codes[TRANSACTION_WRITE] === 'ConditionalCheckFailed') {
          throw await this.notPendingError(transaction.id);
        }
        const isStockConflict = RETRYABLE_PRODUCT_CODES.includes(
          codes[PRODUCT_WRITE] ?? '',
        );
        if (!isStockConflict || attempt === MAX_STOCK_WRITE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  private stockUpdate(before: Product, after: Product): WriteItem {
    return {
      Update: {
        TableName: this.tables.products,
        Key: { productId: before.id },
        UpdateExpression:
          'SET availableStock = :available, reservedStock = :reserved, updatedAt = :updatedAt',
        ConditionExpression:
          'availableStock = :readAvailable AND reservedStock = :readReserved',
        ExpressionAttributeValues: {
          ':available': after.availableStock,
          ':reserved': after.reservedStock,
          ':updatedAt': after.updatedAt.toISOString(),
          ':readAvailable': before.availableStock,
          ':readReserved': before.reservedStock,
        },
      },
    };
  }

  private async getProduct(id: string): Promise<Product> {
    const { Item } = await this.client.send(
      new GetCommand({
        TableName: this.tables.products,
        Key: { productId: id },
      }),
    );
    if (!Item) {
      throw new ProductNotFoundError(id);
    }
    return toProduct(Item as ProductItem);
  }

  private async notPendingError(id: string): Promise<Error> {
    const stored = await this.findById(id);
    return stored
      ? new TransactionNotPendingError(id, stored.transaction.status)
      : new TransactionNotFoundError(id);
  }
}
