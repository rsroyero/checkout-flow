import { Test } from '@nestjs/testing';
import { CUSTOMER_REPOSITORY } from '../../../domain/ports/customer.repository';
import { PRODUCT_REPOSITORY } from '../../../domain/ports/product.repository';
import { TRANSACTION_REPOSITORY } from '../../../domain/ports/transaction.repository';
import { PersistenceConfig } from '../../config/app-config';
import { DynamoDbCustomerRepository } from './dynamodb/dynamodb-customer.repository';
import { DynamoDbProductRepository } from './dynamodb/dynamodb-product.repository';
import { DynamoDbTransactionRepository } from './dynamodb/dynamodb-transaction.repository';
import { InMemoryCustomerRepository } from './in-memory/in-memory-customer.repository';
import { InMemoryProductRepository } from './in-memory/in-memory-product.repository';
import { InMemoryTransactionRepository } from './in-memory/in-memory-transaction.repository';
import { persistenceProviders } from './persistence.providers';

const resolveRepositories = async (persistence: PersistenceConfig) => {
  const moduleRef = await Test.createTestingModule({
    providers: persistenceProviders(persistence),
  }).compile();
  return [PRODUCT_REPOSITORY, CUSTOMER_REPOSITORY, TRANSACTION_REPOSITORY].map(
    (token) => moduleRef.get<object>(token),
  );
};

describe('persistenceProviders', () => {
  it('binds the repository ports to the DynamoDB adapters', async () => {
    const repositories = await resolveRepositories({
      type: 'dynamodb',
      tables: { products: 'p', customers: 'c', transactions: 't' },
    });

    expect(repositories).toEqual([
      expect.any(DynamoDbProductRepository),
      expect.any(DynamoDbCustomerRepository),
      expect.any(DynamoDbTransactionRepository),
    ]);
  });

  it('binds the repository ports to the in-memory adapters with the seeded products', async () => {
    const [products, customers, transactions] = await resolveRepositories({
      type: 'memory',
    });

    expect(products).toBeInstanceOf(InMemoryProductRepository);
    expect(customers).toBeInstanceOf(InMemoryCustomerRepository);
    expect(transactions).toBeInstanceOf(InMemoryTransactionRepository);
    await expect(
      (products as InMemoryProductRepository).findAll(),
    ).resolves.toHaveLength(3);
  });
});
