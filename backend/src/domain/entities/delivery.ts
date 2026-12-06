import { DeliveryStatus } from '../enums/delivery-status';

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
}
