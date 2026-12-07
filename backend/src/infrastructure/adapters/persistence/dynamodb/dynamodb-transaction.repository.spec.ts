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
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { Delivery } from '../../../../domain/entities/delivery';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { InsufficientStockError } from '../../../../domain/errors/insufficient-stock.error';
import { ProductNotFoundError } from '../../../../domain/errors/product-not-found.error';
import { TransactionNotFoundError } from '../../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../../domain/errors/transaction-not-pending.error';
import {
  buildProduct,
  documentClient,
  now,
  pendingDelivery,
  pendingTransaction,
  tables,
} from './dynamodb.fixtures';
import { PENDING_EXPIRATION_INDEX } from './dynamodb-tables';
import { DynamoDbTransactionRepository } from './dynamodb-transaction.repository';
import { toProductItem } from './product.item';
import { toDeliveryItem, toTransactionItem } from './transaction.items';

const cancelled = (...codes: string[]) =>
  new TransactionCanceledException({
    message: 'Transaction cancelled',
    $metadata: {},
    CancellationReasons: codes.length
      ? codes.map((Code) => ({ Code }))
      : undefined,
  });

const stockChanged = () => cancelled('ConditionalCheckFailed', 'None', 'None');

const approvedTransaction = pendingTransaction.approve(now);
const assignedDelivery = pendingDelivery.assign(now);

describe('DynamoDbTransactionRepository', () => {
  const dynamoDb = mockClient(DynamoDBDocumentClient);
  const repository = new DynamoDbTransactionRepository(
    documentClient(),
    tables,
  );

  const givenProduct = (availableStock: number, reservedStock: number) =>
    dynamoDb.on(GetCommand).resolves({
      Item: toProductItem(buildProduct(availableStock, reservedStock)),
    });
  const givenStored = (...items: object[]) =>
    dynamoDb.on(QueryCommand).resolves({ Items: items });
  const writes = () =>
    dynamoDb
      .commandCalls(TransactWriteCommand)
      .map((call) => call.args[0].input.TransactItems ?? []);

  beforeEach(() => dynamoDb.reset());

  describe('create', () => {
    it('reserves the stock and saves the transaction and its delivery in one transaction', async () => {
      givenProduct(10, 0);
      dynamoDb.on(TransactWriteCommand).resolves({});

      await repository.create(pendingTransaction, pendingDelivery);

      const [productWrite, transactionWrite, deliveryWrite] = writes()[0];
      expect(productWrite.Update).toEqual(
        expect.objectContaining({
          TableName: tables.products,
          Key: { productId: 'mechanical-keyboard' },
          ConditionExpression:
            'availableStock = :readAvailable AND reservedStock = :readReserved',
          ExpressionAttributeValues: expect.objectContaining({
            ':available': 8,
            ':reserved': 2,
            ':readAvailable': 10,
            ':readReserved': 0,
          }) as object,
        }),
      );
      expect(transactionWrite.Put).toEqual({
        TableName: tables.transactions,
        Item: toTransactionItem(pendingTransaction),
      });
      expect(transactionWrite.Put?.Item).toEqual(
        expect.objectContaining({
          recordType: 'TRANSACTION',
          pendingStatus: 'PENDING',
          expiresAt: '2026-12-06T15:15:00.000Z',
        }),
      );
      expect(deliveryWrite.Put).toEqual({
        TableName: tables.transactions,
        Item: toDeliveryItem(pendingDelivery),
      });
    });

    it('reads the product again and retries when another purchase changed the stock', async () => {
      dynamoDb
        .on(GetCommand)
        .resolvesOnce({ Item: toProductItem(buildProduct(10, 0)) })
        .resolves({ Item: toProductItem(buildProduct(9, 1)) });
      dynamoDb
        .on(TransactWriteCommand)
        .rejectsOnce(stockChanged())
        .resolves({});

      await repository.create(pendingTransaction, pendingDelivery);

      const retried = writes()[1][0].Update?.ExpressionAttributeValues;
      expect(retried).toEqual(
        expect.objectContaining({ ':available': 7, ':reserved': 3 }),
      );
    });

    it('fails with InsufficientStockError when the stock left after a conflict is not enough', async () => {
      dynamoDb
        .on(GetCommand)
        .resolvesOnce({ Item: toProductItem(buildProduct(2, 0)) })
        .resolves({ Item: toProductItem(buildProduct(1, 1)) });
      dynamoDb.on(TransactWriteCommand).rejects(stockChanged());

      await expect(
        repository.create(pendingTransaction, pendingDelivery),
      ).rejects.toThrow(
        new InsufficientStockError('mechanical-keyboard', 2, 1),
      );
    });

    it('gives up after three conflicting attempts', async () => {
      givenProduct(10, 0);
      dynamoDb.on(TransactWriteCommand).rejects(stockChanged());

      await expect(
        repository.create(pendingTransaction, pendingDelivery),
      ).rejects.toBeInstanceOf(TransactionCanceledException);
      expect(writes()).toHaveLength(3);
    });

    it('fails with ProductNotFoundError when the product does not exist', async () => {
      dynamoDb.on(GetCommand).resolves({});

      await expect(
        repository.create(pendingTransaction, pendingDelivery),
      ).rejects.toThrow(new ProductNotFoundError('mechanical-keyboard'));
    });

    it.each([
      [
        'a cancellation for another reason',
        cancelled('None', 'None', 'ValidationError'),
      ],
      ['a cancellation without reasons', cancelled()],
      ['any other error', new Error('ProvisionedThroughputExceeded')],
    ])('does not retry on %s', async (_, error) => {
      givenProduct(10, 0);
      dynamoDb.on(TransactWriteCommand).rejects(error);

      await expect(
        repository.create(pendingTransaction, pendingDelivery),
      ).rejects.toBe(error);
      expect(writes()).toHaveLength(1);
    });
  });

  describe('close', () => {
    it('sells the reserved units and saves the closed transaction only if it is still pending', async () => {
      givenProduct(8, 2);
      dynamoDb.on(TransactWriteCommand).resolves({});

      await repository.close(approvedTransaction, assignedDelivery);

      const [productWrite, transactionWrite, deliveryWrite] = writes()[0];
      expect(productWrite.Update?.ExpressionAttributeValues).toEqual(
        expect.objectContaining({ ':available': 8, ':reserved': 0 }),
      );
      expect(transactionWrite.Put).toEqual({
        TableName: tables.transactions,
        Item: toTransactionItem(approvedTransaction),
        ConditionExpression: '#status = :pending',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':pending': 'PENDING' },
      });
      expect(transactionWrite.Put?.Item).not.toHaveProperty('pendingStatus');
      expect(deliveryWrite.Put?.Item).toEqual(toDeliveryItem(assignedDelivery));
    });

    it('returns the units to the available stock when the payment was declined', async () => {
      givenProduct(8, 2);
      dynamoDb.on(TransactWriteCommand).resolves({});

      await repository.close(
        pendingTransaction.decline('Fondos insuficientes', now),
        pendingDelivery.cancel(now),
      );

      expect(writes()[0][0].Update?.ExpressionAttributeValues).toEqual(
        expect.objectContaining({ ':available': 10, ':reserved': 0 }),
      );
    });

    it('fails with TransactionNotPendingError when it was already closed', async () => {
      givenProduct(8, 2);
      dynamoDb
        .on(TransactWriteCommand)
        .rejects(cancelled('None', 'ConditionalCheckFailed', 'None'));
      givenStored(
        toTransactionItem(approvedTransaction),
        toDeliveryItem(assignedDelivery),
      );

      await expect(
        repository.close(approvedTransaction, assignedDelivery),
      ).rejects.toThrow(
        new TransactionNotPendingError('t-001', TransactionStatus.APPROVED),
      );
    });

    it('fails with TransactionNotFoundError when it does not exist', async () => {
      givenProduct(8, 2);
      dynamoDb
        .on(TransactWriteCommand)
        .rejects(cancelled('None', 'ConditionalCheckFailed', 'None'));
      givenStored();

      await expect(
        repository.close(approvedTransaction, assignedDelivery),
      ).rejects.toThrow(new TransactionNotFoundError('t-001'));
    });
  });

  describe('savePayment', () => {
    const withPayment = pendingTransaction.attachPayment(
      'gw-1',
      'VISA',
      '4242',
      now,
    );

    it('saves the payment data only if the transaction is still pending', async () => {
      dynamoDb.on(PutCommand).resolves({});

      await repository.savePayment(withPayment);

      expect(dynamoDb.commandCalls(PutCommand)[0].args[0].input).toEqual({
        TableName: tables.transactions,
        Item: toTransactionItem(withPayment),
        ConditionExpression: '#status = :pending',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':pending': 'PENDING' },
      });
      expect(dynamoDb.commandCalls(TransactWriteCommand)).toHaveLength(0);
    });

    it('fails with TransactionNotPendingError when it was already closed', async () => {
      dynamoDb
        .on(PutCommand)
        .rejects(
          new ConditionalCheckFailedException({ message: 'x', $metadata: {} }),
        );
      givenStored(
        toTransactionItem(approvedTransaction),
        toDeliveryItem(assignedDelivery),
      );

      await expect(repository.savePayment(withPayment)).rejects.toThrow(
        new TransactionNotPendingError('t-001', TransactionStatus.APPROVED),
      );
    });

    it('propagates any other error', async () => {
      const error = new Error('InternalServerError');
      dynamoDb.on(PutCommand).rejects(error);

      await expect(repository.savePayment(withPayment)).rejects.toBe(error);
    });
  });

  describe('findById', () => {
    it('queries the item collection and rebuilds the transaction with its delivery', async () => {
      givenStored(
        toDeliveryItem(pendingDelivery),
        toTransactionItem(pendingTransaction),
      );

      await expect(repository.findById('t-001')).resolves.toEqual({
        transaction: pendingTransaction,
        delivery: pendingDelivery,
      });
      expect(dynamoDb.commandCalls(QueryCommand)[0].args[0].input).toEqual({
        TableName: tables.transactions,
        KeyConditionExpression: 'transactionId = :id',
        ExpressionAttributeValues: { ':id': 't-001' },
      });
    });

    it('keeps the optional payment and delivery fields', async () => {
      const withPayment = pendingTransaction
        .attachPayment('gw-1', 'VISA', '4242', now)
        .decline('Fondos insuficientes', now);
      const withPostalCode = Delivery.create(
        'd-001',
        't-001',
        'Calle 10 # 20-30',
        'Medellín',
        'Antioquia',
        '050021',
        now,
      );
      givenStored(
        toTransactionItem(withPayment),
        toDeliveryItem(withPostalCode),
      );

      await expect(repository.findById('t-001')).resolves.toEqual({
        transaction: withPayment,
        delivery: withPostalCode,
      });
    });

    it.each([
      ['nothing is stored', []],
      ['the delivery is missing', [toTransactionItem(pendingTransaction)]],
      ['the transaction is missing', [toDeliveryItem(pendingDelivery)]],
    ])('returns null when %s', async (_, items) => {
      givenStored(...items);

      await expect(repository.findById('t-001')).resolves.toBeNull();
    });

    it('returns null when the query has no items', async () => {
      dynamoDb.on(QueryCommand).resolves({});

      await expect(repository.findById('t-001')).resolves.toBeNull();
    });
  });

  describe('findExpiredPending', () => {
    it('queries the sparse index for pending reservations that expired and loads each one', async () => {
      dynamoDb
        .on(QueryCommand, { IndexName: PENDING_EXPIRATION_INDEX })
        .resolvesOnce({
          Items: [{ transactionId: 't-001' }],
          LastEvaluatedKey: { transactionId: 't-001' },
        })
        .resolvesOnce({ Items: [{ transactionId: 't-404' }] });
      dynamoDb
        .on(QueryCommand, { ExpressionAttributeValues: { ':id': 't-001' } })
        .resolves({
          Items: [
            toTransactionItem(pendingTransaction),
            toDeliveryItem(pendingDelivery),
          ],
        });
      dynamoDb
        .on(QueryCommand, { ExpressionAttributeValues: { ':id': 't-404' } })
        .resolves({ Items: [] });

      const expired = await repository.findExpiredPending(
        new Date('2026-12-06T15:20:00.000Z'),
      );

      expect(expired).toEqual([
        { transaction: pendingTransaction, delivery: pendingDelivery },
      ]);
      expect(
        dynamoDb.commandCalls(QueryCommand)[0].args[0].input,
      ).toMatchObject({
        TableName: tables.transactions,
        IndexName: PENDING_EXPIRATION_INDEX,
        KeyConditionExpression:
          'pendingStatus = :pending AND expiresAt <= :now',
        ExpressionAttributeValues: {
          ':pending': 'PENDING',
          ':now': '2026-12-06T15:20:00.000Z',
        },
      });
    });

    it('returns an empty list when the index page has no items', async () => {
      dynamoDb.on(QueryCommand).resolves({});

      await expect(repository.findExpiredPending(now)).resolves.toEqual([]);
    });
  });
});
