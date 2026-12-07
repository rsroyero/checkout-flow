import { Provider } from '@nestjs/common';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { CUSTOMER_REPOSITORY } from '../../../domain/ports/customer.repository';
import { PRODUCT_REPOSITORY } from '../../../domain/ports/product.repository';
import { TRANSACTION_REPOSITORY } from '../../../domain/ports/transaction.repository';
import { PersistenceConfig } from '../../config/app-config';
import { createDocumentClient } from './dynamodb/document-client';
import { DynamoDbCustomerRepository } from './dynamodb/dynamodb-customer.repository';
import { DynamoDbProductRepository } from './dynamodb/dynamodb-product.repository';
import { DynamoDbTables } from './dynamodb/dynamodb-tables';
import { DynamoDbTransactionRepository } from './dynamodb/dynamodb-transaction.repository';
import { InMemoryCustomerRepository } from './in-memory/in-memory-customer.repository';
import { InMemoryProductRepository } from './in-memory/in-memory-product.repository';
import { InMemoryTransactionRepository } from './in-memory/in-memory-transaction.repository';
import { seedProducts } from './products.seed';

export const persistenceProviders = (
  persistence: PersistenceConfig,
): Provider[] =>
  persistence.type === 'dynamodb'
    ? dynamoDbProviders(persistence.tables)
    : inMemoryProviders();

const dynamoDbProviders = (tables: DynamoDbTables): Provider[] => [
  { provide: DynamoDBDocumentClient, useFactory: createDocumentClient },
  {
    provide: PRODUCT_REPOSITORY,
    useFactory: (client: DynamoDBDocumentClient) =>
      new DynamoDbProductRepository(client, tables.products),
    inject: [DynamoDBDocumentClient],
  },
  {
    provide: CUSTOMER_REPOSITORY,
    useFactory: (client: DynamoDBDocumentClient) =>
      new DynamoDbCustomerRepository(client, tables.customers),
    inject: [DynamoDBDocumentClient],
  },
  {
    provide: TRANSACTION_REPOSITORY,
    useFactory: (client: DynamoDBDocumentClient) =>
      new DynamoDbTransactionRepository(client, tables),
    inject: [DynamoDBDocumentClient],
  },
];

const inMemoryProviders = (): Provider[] => [
  {
    provide: InMemoryProductRepository,
    useFactory: () => new InMemoryProductRepository(seedProducts()),
  },
  { provide: PRODUCT_REPOSITORY, useExisting: InMemoryProductRepository },
  { provide: CUSTOMER_REPOSITORY, useClass: InMemoryCustomerRepository },
  {
    provide: TRANSACTION_REPOSITORY,
    useFactory: (products: InMemoryProductRepository) =>
      new InMemoryTransactionRepository(products),
    inject: [InMemoryProductRepository],
  },
];
