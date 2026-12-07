import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { buildProduct, documentClient, tables } from './dynamodb.fixtures';
import { toProductItem } from './product.item';
import { seedProductsTable } from './seed-products-table';

const alreadyExists = () =>
  new ConditionalCheckFailedException({ message: 'exists', $metadata: {} });

describe('seedProductsTable', () => {
  const dynamoDb = mockClient(DynamoDBDocumentClient);
  const product = buildProduct();

  beforeEach(() => dynamoDb.reset());

  it('inserts each product only if it does not exist yet', async () => {
    dynamoDb.on(PutCommand).resolves({});

    const inserted = await seedProductsTable(
      documentClient(),
      tables.products,
      [product],
    );

    expect(inserted).toBe(1);
    expect(dynamoDb.commandCalls(PutCommand)[0].args[0].input).toEqual({
      TableName: tables.products,
      Item: toProductItem(product),
      ConditionExpression: 'attribute_not_exists(productId)',
    });
  });

  it('skips the products that already exist, keeping their stock', async () => {
    dynamoDb.on(PutCommand).rejects(alreadyExists());

    await expect(
      seedProductsTable(documentClient(), tables.products, [product]),
    ).resolves.toBe(0);
  });

  it('propagates any other error', async () => {
    dynamoDb.on(PutCommand).rejects(new Error('AccessDenied'));

    await expect(
      seedProductsTable(documentClient(), tables.products, [product]),
    ).rejects.toThrow('AccessDenied');
  });
});
