import { TransactionStatus } from '../enums/transaction-status';

export class Transaction {
  constructor(
    /** Transaction number; also the reference sent to the payment provider. */
    readonly id: string,
    readonly status: TransactionStatus,
    readonly productId: string,
    readonly customerId: string,
    readonly customerEmail: string,
    readonly quantity: number,
    /** Unit price when the transaction was created. */
    readonly unitPriceInCents: number,
    readonly productAmountInCents: number,
    readonly baseFeeInCents: number,
    readonly deliveryFeeInCents: number,
    readonly totalAmountInCents: number,
    readonly currency: string,
    /** When the stock reservation expires. */
    readonly expiresAt: Date,
    readonly createdAt: Date,
    readonly updatedAt: Date,
    readonly cardBrand?: string,
    readonly cardLastFour?: string,
    /** Id assigned by the payment provider, once the payment is created. */
    readonly gatewayTransactionId?: string,
    /** Reason for a declined or failed payment. */
    readonly statusMessage?: string,
  ) {}
}
