import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { Delivery } from '../../../../domain/entities/delivery';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { InsufficientStockError } from '../../../../domain/errors/insufficient-stock.error';
import { TransactionNotFoundError } from '../../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../../domain/errors/transaction-not-pending.error';
import {
  documentClient,
  now,
  pendingDelivery,
  pendingTransaction,
  tables,
} from './dynamodb.fixtures';
import { DynamoDbTransactionRepository } from './dynamodb-transaction.repository';
import { toDeliveryItem, toTransactionItem } from './transaction.items';

const cancelled = (...codes: string[]) =>
  new TransactionCanceledException({
    message: 'Transaction cancelled',
    $metadata: {},
    CancellationReasons: codes.length
      ? codes.map((Code) => ({ Code }))
      : undefined,
  });

const approvedTransaction = pendingTransaction.approve(now);
const assignedDelivery = pendingDelivery.assign(now);

describe('DynamoDbTransactionRepository', () => {
  const dynamoDb = mockClient(DynamoDBDocumentClient);
  const repository = new DynamoDbTransactionRepository(
    documentClient(),
    tables,
  );

  const givenStored = (...items: object[]) =>
    dynamoDb.on(QueryCommand).resolves({ Items: items });
  const writes = () =>
    dynamoDb
      .commandCalls(TransactWriteCommand)
      .map((call) => call.args[0].input.TransactItems ?? []);

  beforeEach(() => dynamoDb.reset());

  describe('create', () => {
    it('reserves the stock and saves the transaction and its delivery in one atomic write', async () => {
      dynamoDb.on(TransactWriteCommand).resolves({});

      await repository.create(pendingTransaction, pendingDelivery);

      const [productWrite, transactionWrite, deliveryWrite] = writes()[0];
      expect(productWrite.Update).toEqual({
        TableName: tables.products,
        Key: { productId: 'mechanical-keyboard' },
        UpdateExpression:
          'SET availableStock = availableStock + :available, reservedStock = reservedStock + :reserved, updatedAt = :updatedAt',
        ConditionExpression:
          'availableStock >= :minAvailable AND reservedStock >= :minReserved',
        ExpressionAttributeValues: {
          ':available': -2,
          ':reserved': 2,
          ':updatedAt': pendingTransaction.updatedAt.toISOString(),
          ':minAvailable': 2,
          ':minReserved': 0,
        },
      });
      expect(transactionWrite.Put).toEqual({
        TableName: tables.transactions,
        Item: toTransactionItem(pendingTransaction),
      });
      expect(deliveryWrite.Put).toEqual({
        TableName: tables.transactions,
        Item: toDeliveryItem(pendingDelivery),
      });
    });

    it('fails with InsufficientStockError when the stock condition fails', async () => {
      dynamoDb
        .on(TransactWriteCommand)
        .rejects(cancelled('ConditionalCheckFailed', 'None', 'None'));

      await expect(
        repository.create(pendingTransaction, pendingDelivery),
      ).rejects.toThrow(new InsufficientStockError('mechanical-keyboard', 2));
    });

    it.each([
      [
        'a cancellation for another reason',
        cancelled('None', 'None', 'ValidationError'),
      ],
      ['a cancellation without reasons', cancelled()],
      ['any other error', new Error('ProvisionedThroughputExceeded')],
    ])('propagates %s', async (_, error) => {
      dynamoDb.on(TransactWriteCommand).rejects(error);

      await expect(
        repository.create(pendingTransaction, pendingDelivery),
      ).rejects.toBe(error);
    });
  });

  describe('close', () => {
    it('sells the reserved units and saves the closed transaction only if it is still pending', async () => {
      dynamoDb.on(TransactWriteCommand).resolves({});

      await repository.close(approvedTransaction, assignedDelivery);

      const [productWrite, transactionWrite, deliveryWrite] = writes()[0];
      expect(productWrite.Update?.ExpressionAttributeValues).toEqual(
        expect.objectContaining({
          ':available': 0,
          ':reserved': -2,
          ':minAvailable': 0,
          ':minReserved': 2,
        }),
      );
      expect(transactionWrite.Put).toEqual({
        TableName: tables.transactions,
        Item: toTransactionItem(approvedTransaction),
        ConditionExpression: '#status = :pending',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':pending': 'PENDING' },
      });
      expect(deliveryWrite.Put?.Item).toEqual(toDeliveryItem(assignedDelivery));
    });

    it('returns the units to the available stock when the payment was declined', async () => {
      dynamoDb.on(TransactWriteCommand).resolves({});

      await repository.close(
        pendingTransaction.decline('Fondos insuficientes', now),
        pendingDelivery.cancel(now),
      );

      expect(writes()[0][0].Update?.ExpressionAttributeValues).toEqual(
        expect.objectContaining({ ':available': 2, ':reserved': -2 }),
      );
    });

    it('propagates a failed stock condition, since the reserved units are missing', async () => {
      const error = cancelled('ConditionalCheckFailed', 'None', 'None');
      dynamoDb.on(TransactWriteCommand).rejects(error);

      await expect(
        repository.close(approvedTransaction, assignedDelivery),
      ).rejects.toBe(error);
    });

    it('fails with TransactionNotPendingError when it was already closed', async () => {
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
});
