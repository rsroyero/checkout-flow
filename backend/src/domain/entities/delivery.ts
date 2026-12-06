import { DeliveryStatus } from '../enums/delivery-status';
import { DeliveryNotPendingError } from '../errors/delivery-not-pending.error';

export class Delivery {
  constructor(
    readonly id: string,
    readonly transactionId: string,
    readonly addressLine: string,
    readonly city: string,
    /** Department (administrative region). */
    readonly region: string,
    readonly status: DeliveryStatus,
    readonly createdAt: Date,
    readonly updatedAt: Date,
    readonly postalCode?: string,
  ) {}

  /** Creates a PENDING delivery for a new transaction. */
  static create(
    id: string,
    transactionId: string,
    addressLine: string,
    city: string,
    region: string,
    postalCode?: string,
    now: Date = new Date(),
  ): Delivery {
    return new Delivery(
      id,
      transactionId,
      addressLine,
      city,
      region,
      DeliveryStatus.PENDING,
      now,
      now,
      postalCode,
    );
  }

  /** The payment was approved: the product is assigned to the customer. */
  assign(now: Date = new Date()): Delivery {
    return this.close(DeliveryStatus.ASSIGNED, now);
  }

  /** The payment failed or the reservation expired: nothing will be shipped. */
  cancel(now: Date = new Date()): Delivery {
    return this.close(DeliveryStatus.CANCELLED, now);
  }

  /** A delivery only leaves PENDING once. */
  private close(status: DeliveryStatus, now: Date): Delivery {
    if (this.status !== DeliveryStatus.PENDING) {
      throw new DeliveryNotPendingError(this.id, this.status);
    }
    return new Delivery(
      this.id,
      this.transactionId,
      this.addressLine,
      this.city,
      this.region,
      status,
      this.createdAt,
      now,
      this.postalCode,
    );
  }
}
