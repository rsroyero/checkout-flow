import { CheckoutSettings } from '../../application/use-cases/create-transaction.use-case';
import { PaymentGatewaySettings } from '../adapters/payment-gateway/http-payment-gateway';

export const APP_CONFIG = Symbol('AppConfig');

export type AppConfig = {
  port: number;
  corsOrigin: string;
  checkout: CheckoutSettings;
  paymentGateway: PaymentGatewaySettings;
};

const DEFAULT_PORT = 3000;

export const loadConfig = (env: NodeJS.ProcessEnv): AppConfig => ({
  port: env.PORT ? readPositiveInteger(env, 'PORT') : DEFAULT_PORT,
  corsOrigin: readString(env, 'CORS_ORIGIN'),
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
