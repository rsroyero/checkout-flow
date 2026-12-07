import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { toCustomerItem } from './customer.item';
import { DynamoDbCustomerRepository } from './dynamodb-customer.repository';
import { customer, documentClient, tables } from './dynamodb.fixtures';

describe('DynamoDbCustomerRepository', () => {
  const dynamoDb = mockClient(DynamoDBDocumentClient);
  const repository = new DynamoDbCustomerRepository(
    documentClient(),
    tables.customers,
  );

  beforeEach(() => dynamoDb.reset());

  describe('findByEmail', () => {
    it('gets the customer by its email', async () => {
      dynamoDb.on(GetCommand).resolves({ Item: toCustomerItem(customer) });

      await expect(repository.findByEmail(customer.email)).resolves.toEqual(
        customer,
      );
      expect(dynamoDb.commandCalls(GetCommand)[0].args[0].input).toEqual({
        TableName: tables.customers,
        Key: { email: 'ana@example.com' },
      });
    });

    it('returns null when the customer does not exist', async () => {
      dynamoDb.on(GetCommand).resolves({});

      await expect(
        repository.findByEmail('nadie@example.com'),
      ).resolves.toBeNull();
    });
  });

  describe('save', () => {
    it('puts the customer item keyed by email', async () => {
      dynamoDb.on(PutCommand).resolves({});

      await repository.save(customer);

      expect(dynamoDb.commandCalls(PutCommand)[0].args[0].input).toEqual({
        TableName: tables.customers,
        Item: {
          email: 'ana@example.com',
          customerId: 'c-001',
          fullName: 'Ana Gómez',
          phoneNumber: '3001234567',
          createdAt: '2026-12-06T15:00:00.000Z',
          updatedAt: '2026-12-06T15:00:00.000Z',
        },
      });
    });
  });
});
