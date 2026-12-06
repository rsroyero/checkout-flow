import { DeliveryStatus } from '../enums/delivery-status';
import { DomainError } from './domain-error';

export class DeliveryNotPendingError extends DomainError {
  constructor(
    readonly deliveryId: string,
    readonly status: DeliveryStatus,
  ) {
    super(`Delivery ${deliveryId} is ${status}, not PENDING`);
  }
}
