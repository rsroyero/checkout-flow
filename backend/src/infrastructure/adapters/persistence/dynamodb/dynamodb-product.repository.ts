import {
  DynamoDBDocumentClient,
  GetCommand,
  paginateScan,
} from '@aws-sdk/lib-dynamodb';
import { Product } from '../../../../domain/entities/product';
import { ProductRepository } from '../../../../domain/ports/product.repository';
import { ProductItem, toProduct } from './product.item';

export class DynamoDbProductRepository implements ProductRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async findAll(): Promise<Product[]> {
    const products: Product[] = [];
    const pages = paginateScan(
      { client: this.client },
      { TableName: this.tableName },
    );
    for await (const page of pages) {
      const items = (page.Items ?? []) as ProductItem[];
      products.push(...items.map(toProduct));
    }
    return products;
  }

  async findById(id: string): Promise<Product | null> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { productId: id } }),
    );
    return Item ? toProduct(Item as ProductItem) : null;
  }
}
