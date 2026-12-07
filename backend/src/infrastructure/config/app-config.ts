import { CheckoutSettings } from '../../application/use-cases/create-transaction.use-case';
import { DynamoDbTables } from '../adapters/persistence/dynamodb/dynamodb-tables';
import { PaymentGatewaySettings } from '../adapters/payment-gateway/http-payment-gateway';

export const APP_CONFIG = Symbol('AppConfig');

export type PersistenceConfig =
  { type: 'memory' } | { type: 'dynamodb'; tables: DynamoDbTables };

export type AppConfig = {
  port: number;
  corsOrigin: string;
  persistence: PersistenceConfig;
  checkout: CheckoutSettings;
  paymentGateway: PaymentGatewaySettings;
};

const DEFAULT_PORT = 3000;

export const loadConfig = (env: NodeJS.ProcessEnv): AppConfig => ({
  port: env.PORT ? readPositiveInteger(env, 'PORT') : DEFAULT_PORT,
  corsOrigin: readString(env, 'CORS_ORIGIN'),
  persistence: readPersistence(env),
  checkout: {
    baseFeeInCents: readPositiveInteger(env, 'BASE_FEE_IN_CENTS'),
    deliveryFeeInCents: readPositiveInteger(env, 'DELIVERY_FEE_IN_CENTS'),
    reservationMinutes: readPositiveInteger(env, 'RESERVATION_MINUTES'),
  },
  paymentGateway: {
    baseUrl: readString(env, 'PAYMENT_GATEWAY_BASE_URL').replace(/\/+$/, ''),
    publicKey: readString(env, 'PAYMENT_GATEWAY_PUBLIC_KEY'),
    privateKey: readString(env, 'PAYMENT_GATEWAY_PRIVATE_KEY'),
    integritySecret: readString(env, 'PAYMENT_GATEWAY_INTEGRITY_SECRET'),
  },
});

const readPersistence = (env: NodeJS.ProcessEnv): PersistenceConfig => {
  const type = readString(env, 'PERSISTENCE');
  if (type === 'dynamodb') {
    return {
      type,
      tables: {
        products: readString(env, 'DYNAMODB_PRODUCTS_TABLE'),
        customers: readString(env, 'DYNAMODB_CUSTOMERS_TABLE'),
        transactions: readString(env, 'DYNAMODB_TRANSACTIONS_TABLE'),
      },
    };
  }
  if (type !== 'memory') {
    throw new Error('PERSISTENCE must be "memory" or "dynamodb"');
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('In-memory persistence must not run in production');
  }
  return { type };
};

const readString = (env: NodeJS.ProcessEnv, name: string): string => {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
};

const readPositiveInteger = (env: NodeJS.ProcessEnv, name: string): number => {
  const value = Number(readString(env, name));
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer`);
  }
  return value;
};
