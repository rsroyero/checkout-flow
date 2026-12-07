import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { buildProduct, documentClient, tables } from './dynamodb.fixtures';
import { DynamoDbProductRepository } from './dynamodb-product.repository';
import { toProductItem } from './product.item';

describe('DynamoDbProductRepository', () => {
  const dynamoDb = mockClient(DynamoDBDocumentClient);
  const repository = new DynamoDbProductRepository(
    documentClient(),
    tables.products,
  );
  const product = buildProduct(8, 2);

  beforeEach(() => dynamoDb.reset());

  describe('findAll', () => {
    it('scans every page of the table and maps the items to products', async () => {
      dynamoDb
        .on(ScanCommand)
        .resolvesOnce({
          Items: [toProductItem(product)],
          LastEvaluatedKey: { productId: product.id },
        })
        .resolvesOnce({ Items: [toProductItem(buildProduct(5, 0))] });

      const products = await repository.findAll();

      expect(products).toEqual([product, buildProduct(5, 0)]);
      expect(dynamoDb.commandCalls(ScanCommand)[1].args[0].input).toEqual({
        TableName: tables.products,
        ExclusiveStartKey: { productId: product.id },
      });
    });

    it('returns an empty list when the table has no items', async () => {
      dynamoDb.on(ScanCommand).resolves({});

      await expect(repository.findAll()).resolves.toEqual([]);
    });
  });

  describe('findById', () => {
    it('gets the product by its partition key', async () => {
      dynamoDb.on(GetCommand).resolves({ Item: toProductItem(product) });

      await expect(repository.findById(product.id)).resolves.toEqual(product);
      expect(dynamoDb.commandCalls(GetCommand)[0].args[0].input).toEqual({
        TableName: tables.products,
        Key: { productId: product.id },
      });
    });

    it('returns null when the item does not exist', async () => {
      dynamoDb.on(GetCommand).resolves({});

      await expect(repository.findById('missing')).resolves.toBeNull();
    });
  });
});
