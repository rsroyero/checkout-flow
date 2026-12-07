export type Product = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  priceInCents: number;
  currency: string;
  availableStock: number;
};

export type Fees = { baseFeeInCents: number; deliveryFeeInCents: number };

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR';

export type Transaction = {
  id: string;
  status: TransactionStatus;
  statusMessage?: string;
  productId: string;
  quantity: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalAmountInCents: number;
  currency: string;
  cardBrand?: string;
  cardLastFour?: string;
  delivery: {
    status: 'PENDING' | 'ASSIGNED' | 'CANCELLED';
    addressLine: string;
    city: string;
    region: string;
    postalCode?: string;
  };
};

export type CustomerData = {
  email: string;
  fullName: string;
  phoneNumber: string;
};

export type DeliveryData = {
  addressLine: string;
  city: string;
  region: string;
  postalCode?: string;
};

export type CreateTransactionRequest = {
  productId: string;
  quantity: number;
  cardToken: string;
  customer: CustomerData;
  delivery: DeliveryData;
};

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type ApiClient = {
  getProducts(): Promise<Product[]>;
  getFees(): Promise<Fees>;
  createTransaction(request: CreateTransactionRequest): Promise<Transaction>;
  getTransaction(id: string): Promise<Transaction>;
};

type ErrorBody = { message?: string | string[] };

export const createApiClient = (
  baseUrl: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): ApiClient => {
  const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetchFn(`${baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as ErrorBody;
      const message = [body.message ?? response.statusText].flat().join(', ');
      throw new ApiError(response.status, message);
    }
    return (await response.json()) as T;
  };

  return {
    getProducts: () => request<Product[]>('/products'),
    getFees: () => request<Fees>('/fees'),
    createTransaction: (body) =>
      request<Transaction>('/transactions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getTransaction: (id) =>
      request<Transaction>(`/transactions/${encodeURIComponent(id)}`),
  };
};
