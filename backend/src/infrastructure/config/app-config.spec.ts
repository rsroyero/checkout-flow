import { loadConfig } from './app-config';

const validEnv = {
  CORS_ORIGIN: 'http://localhost:5173',
  BASE_FEE_IN_CENTS: '300000',
  DELIVERY_FEE_IN_CENTS: '1000000',
  RESERVATION_MINUTES: '15',
  PAYMENT_GATEWAY_BASE_URL: 'https://gateway.test/v1/',
  PAYMENT_GATEWAY_PUBLIC_KEY: 'pub_test',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'prv_test',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'integrity_test',
};

describe('loadConfig', () => {
  it('reads every setting from the environment', () => {
    expect(loadConfig({ ...validEnv, PORT: '4000' })).toEqual({
      port: 4000,
      corsOrigin: 'http://localhost:5173',
      checkout: {
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
        reservationMinutes: 15,
      },
      paymentGateway: {
        baseUrl: 'https://gateway.test/v1',
        publicKey: 'pub_test',
        privateKey: 'prv_test',
        integritySecret: 'integrity_test',
      },
    });
  });

  it('uses port 3000 when PORT is not set', () => {
    expect(loadConfig(validEnv).port).toBe(3000);
  });

  it.each(Object.keys(validEnv))('fails when %s is missing', (name) => {
    expect(() => loadConfig({ ...validEnv, [name]: ' ' })).toThrow(
      `Missing environment variable ${name}`,
    );
  });

  it.each(['0', '-5', '2.5', 'abc'])(
    'fails when a number setting is %p',
    (value) => {
      expect(() =>
        loadConfig({ ...validEnv, RESERVATION_MINUTES: value }),
      ).toThrow(
        'Environment variable RESERVATION_MINUTES must be a positive integer',
      );
    },
  );
});
