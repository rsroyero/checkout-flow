import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from '@aws-sdk/lib-dynamodb';
import { Customer } from '../../../../domain/entities/customer';
import { CustomerRepository } from '../../../../domain/ports/customer.repository';
import { CustomerItem, toCustomer, toCustomerItem } from './customer.item';

export class DynamoDbCustomerRepository implements CustomerRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async findByEmail(email: string): Promise<Customer | null> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { email } }),
    );
    return Item ? toCustomer(Item as CustomerItem) : null;
  }

  async save(customer: Customer): Promise<void> {
    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: toCustomerItem(customer),
      }),
    );
  }
}
