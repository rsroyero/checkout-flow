export type DynamoDbTables = {
  products: string;
  customers: string;
  transactions: string;
};

export const PENDING_EXPIRATION_INDEX = 'pending-expiration-index';
