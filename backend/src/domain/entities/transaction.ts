import { TransactionStatus } from '../enums/transaction-status';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';
import { TransactionNotPendingError } from '../errors/transaction-not-pending.error';
import { Customer } from './customer';
import { Product } from './product';

const MILLISECONDS_PER_MINUTE = 60_000;

type TransactionChanges = Partial<
  Pick<
    Transaction,
    | 'status'
    | 'gatewayTransactionId'
    | 'statusMessage'
    | 'cardBrand'
    | 'cardLastFour'
  >
>;

export class Transaction {
  constructor(
    readonly id: string,
    readonly status: TransactionStatus,
    readonly productId: string,
    readonly customerId: string,
    readonly customerEmail: string,
    readonly quantity: number,
    readonly unitPriceInCents: number,
    readonly productAmountInCents: number,
    readonly baseFeeInCents: number,
    readonly deliveryFeeInCents: number,
    readonly totalAmountInCents: number,
    readonly currency: string,
    readonly expiresAt: Date,
    readonly createdAt: Date,
    readonly updatedAt: Date,
    readonly cardBrand?: string,
    readonly cardLastFour?: string,
    readonly gatewayTransactionId?: string,
    readonly statusMessage?: string,
  ) {}

  static create(
    id: string,
    product: Product,
    customer: Customer,
    quantity: number,
    baseFeeInCents: number,
    deliveryFeeInCents: number,
    reservationMinutes: number,
    now: Date = new Date(),
  ): Transaction {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new InvalidQuantityError(quantity);
    }
    const productAmountInCents = product.priceInCents * quantity;

    return new Transaction(
      id,
      TransactionStatus.PENDING,
      product.id,
      customer.id,
      customer.email,
      quantity,
      product.priceInCents,
      productAmountInCents,
      baseFeeInCents,
      deliveryFeeInCents,
      productAmountInCents + baseFeeInCents + deliveryFeeInCents,
      product.currency,
      new Date(now.getTime() + reservationMinutes * MILLISECONDS_PER_MINUTE),
      now,
      now,
    );
  }

  attachPayment(
    gatewayTransactionId: string,
    cardBrand?: string,
    cardLastFour?: string,
    now: Date = new Date(),
  ): Transaction {
    return this.withChanges(
      { gatewayTransactionId, cardBrand, cardLastFour },
      now,
    );
  }

  approve(gatewayTransactionId: string, now: Date = new Date()): Transaction {
    return this.withChanges(
      { status: TransactionStatus.APPROVED, gatewayTransactionId },
      now,
    );
  }

  decline(
    gatewayTransactionId: string,
    statusMessage: string,
    now: Date = new Date(),
  ): Transaction {
    return this.withChanges(
      {
        status: TransactionStatus.DECLINED,
        gatewayTransactionId,
        statusMessage,
      },
      now,
    );
  }

  fail(
    statusMessage: string,
    gatewayTransactionId?: string,
    now: Date = new Date(),
  ): Transaction {
    return this.withChanges(
      { status: TransactionStatus.ERROR, gatewayTransactionId, statusMessage },
      now,
    );
  }

  private withChanges(changes: TransactionChanges, now: Date): Transaction {
    if (this.status !== TransactionStatus.PENDING) {
      throw new TransactionNotPendingError(this.id, this.status);
    }
    return new Transaction(
      this.id,
      changes.status ?? this.status,
      this.productId,
      this.customerId,
      this.customerEmail,
      this.quantity,
      this.unitPriceInCents,
      this.productAmountInCents,
      this.baseFeeInCents,
      this.deliveryFeeInCents,
      this.totalAmountInCents,
      this.currency,
      this.expiresAt,
      this.createdAt,
      now,
      changes.cardBrand ?? this.cardBrand,
      changes.cardLastFour ?? this.cardLastFour,
      changes.gatewayTransactionId ?? this.gatewayTransactionId,
      changes.statusMessage ?? this.statusMessage,
    );
  }
}
