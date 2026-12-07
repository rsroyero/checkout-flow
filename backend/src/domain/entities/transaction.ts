import { TransactionStatus } from '../enums/transaction-status';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';
import { TransactionNotPendingError } from '../errors/transaction-not-pending.error';
import { Customer } from './customer';
import { Product } from './product';

export type StockChange = { available: number; reserved: number };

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
      now,
      now,
    );
  }

  /** Pending reserves the units; approved sells them; declined or error returns them to the available stock. */
  stockChange(): StockChange {
    switch (this.status) {
      case TransactionStatus.PENDING:
        return { available: -this.quantity, reserved: this.quantity };
      case TransactionStatus.APPROVED:
        return { available: 0, reserved: -this.quantity };
      default:
        return { available: this.quantity, reserved: -this.quantity };
    }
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

  approve(now: Date = new Date()): Transaction {
    return this.withChanges({ status: TransactionStatus.APPROVED }, now);
  }

  decline(statusMessage: string, now: Date = new Date()): Transaction {
    return this.withChanges(
      { status: TransactionStatus.DECLINED, statusMessage },
      now,
    );
  }

  fail(statusMessage: string, now: Date = new Date()): Transaction {
    return this.withChanges(
      { status: TransactionStatus.ERROR, statusMessage },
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
      this.createdAt,
      now,
      changes.cardBrand ?? this.cardBrand,
      changes.cardLastFour ?? this.cardLastFour,
      changes.gatewayTransactionId ?? this.gatewayTransactionId,
      changes.statusMessage ?? this.statusMessage,
    );
  }
}
