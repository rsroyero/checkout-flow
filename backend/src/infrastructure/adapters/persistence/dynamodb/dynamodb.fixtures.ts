import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { Customer } from '../../../../domain/entities/customer';
import { Delivery } from '../../../../domain/entities/delivery';
import { Product } from '../../../../domain/entities/product';
import { Transaction } from '../../../../domain/entities/transaction';
import { DynamoDbTables } from './dynamodb-tables';

export const now = new Date('2026-12-06T15:00:00.000Z');

export const tables: DynamoDbTables = {
  products: 'products-table',
  customers: 'customers-table',
  transactions: 'transactions-table',
};

export const documentClient = (): DynamoDBDocumentClient =>
  DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'us-east-1' }));

export const buildProduct = (availableStock = 10, reservedStock = 0) =>
  new Product(
    'mechanical-keyboard',
    'Teclado mecánico',
    'Teclado con switches rojos',
    '/images/products/mechanical-keyboard.webp',
    18_990_000,
    'COP',
    availableStock,
    reservedStock,
    now,
    now,
  );

export const customer = Customer.create(
  'c-001',
  'ana@example.com',
  'Ana Gómez',
  '3001234567',
  now,
);

export const pendingTransaction = Transaction.create(
  't-001',
  buildProduct(),
  customer,
  2,
  300_000,
  1_000_000,
  15,
  now,
);

export const pendingDelivery = Delivery.create(
  'd-001',
  't-001',
  'Calle 10 # 20-30',
  'Medellín',
  'Antioquia',
  undefined,
  now,
);
