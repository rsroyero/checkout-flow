import { DeliveryStatus } from '../enums/delivery-status';
import { DeliveryNotPendingError } from '../errors/delivery-not-pending.error';

export class Delivery {
  constructor(
    readonly id: string,
    readonly transactionId: string,
    readonly addressLine: string,
    readonly city: string,
    readonly region: string,
    readonly status: DeliveryStatus,
    readonly createdAt: Date,
    readonly updatedAt: Date,
    readonly postalCode?: string,
  ) {}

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

  assign(now: Date = new Date()): Delivery {
    return this.close(DeliveryStatus.ASSIGNED, now);
  }

  cancel(now: Date = new Date()): Delivery {
    return this.close(DeliveryStatus.CANCELLED, now);
  }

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
