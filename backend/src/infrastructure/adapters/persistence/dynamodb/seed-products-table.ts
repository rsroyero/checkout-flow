import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { Product } from '../../../../domain/entities/product';
import { toProductItem } from './product.item';

/** Inserts the products that do not exist yet, so running it again never resets the stock. Returns how many were inserted. */
export const seedProductsTable = async (
  client: DynamoDBDocumentClient,
  tableName: string,
  products: Product[],
): Promise<number> => {
  const inserted = await Promise.all(
    products.map((product) => insertIfMissing(client, tableName, product)),
  );
  return inserted.filter(Boolean).length;
};

const insertIfMissing = async (
  client: DynamoDBDocumentClient,
  tableName: string,
  product: Product,
): Promise<boolean> => {
  try {
    await client.send(
      new PutCommand({
        TableName: tableName,
        Item: toProductItem(product),
        ConditionExpression: 'attribute_not_exists(productId)',
      }),
    );
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) {
      return false;
    }
    throw error;
  }
};
