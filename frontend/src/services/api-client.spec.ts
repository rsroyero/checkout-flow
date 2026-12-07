/** @jest-environment node */
import { ApiError, createApiClient } from './api-client';
import { fees, keyboard, transaction } from '../test-utils/fixtures';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: { 'Content-Type': 'application/json' },
  });

describe('createApiClient', () => {
  const fetchFn = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
  const api = createApiClient('https://api.test', fetchFn);

  beforeEach(() => fetchFn.mockReset());

  it('gets the products', async () => {
    fetchFn.mockResolvedValue(jsonResponse([keyboard]));

    await expect(api.getProducts()).resolves.toEqual([keyboard]);
    expect(fetchFn).toHaveBeenCalledWith('https://api.test/products', {
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('gets the fees', async () => {
    fetchFn.mockResolvedValue(jsonResponse(fees));

    await expect(api.getFees()).resolves.toEqual(fees);
  });

  it('creates a transaction with a JSON body', async () => {
    fetchFn.mockResolvedValue(jsonResponse(transaction('PENDING')));
    const request = {
      productId: keyboard.id,
      quantity: 1,
      cardToken: 'tok',
      customer: { email: 'a@b.co', fullName: 'Ana', phoneNumber: '3001234567' },
      delivery: { addressLine: 'Calle 1', city: 'Cali', region: 'Valle' },
    };

    await api.createTransaction(request);

    expect(fetchFn).toHaveBeenCalledWith('https://api.test/transactions', {
      method: 'POST',
      body: JSON.stringify(request),
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('gets a transaction escaping its id', async () => {
    fetchFn.mockResolvedValue(jsonResponse(transaction('APPROVED')));

    await api.getTransaction('a/b');

    expect(fetchFn.mock.calls[0][0]).toBe(
      'https://api.test/transactions/a%2Fb',
    );
  });

  it.each([
    [{ message: 'Not enough stock' }, 'Not enough stock'],
    [
      { message: ['quantity must be positive', 'email must be an email'] },
      'quantity must be positive, email must be an email',
    ],
    [{}, 'Error'],
  ])(
    'throws an ApiError with the status and message of %p',
    async (body, message) => {
      fetchFn.mockResolvedValue(jsonResponse(body, 409));

      await expect(api.getFees()).rejects.toEqual(new ApiError(409, message));
    },
  );

  it('throws an ApiError when the error body is not JSON', async () => {
    fetchFn.mockResolvedValue(
      new Response('Bad gateway', { status: 502, statusText: 'Bad Gateway' }),
    );

    await expect(api.getProducts()).rejects.toMatchObject({
      status: 502,
      message: 'Bad Gateway',
    });
  });

  it('uses the global fetch by default', async () => {
    const globalFetch = jest.fn(() => Promise.resolve(jsonResponse([])));
    Object.defineProperty(globalThis, 'fetch', {
      value: globalFetch,
      configurable: true,
    });

    await createApiClient('https://api.test').getProducts();

    expect(globalFetch).toHaveBeenCalledTimes(1);
  });
});
