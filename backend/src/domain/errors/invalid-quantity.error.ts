import { DomainError } from './domain-error';

export class InvalidQuantityError extends DomainError {
  constructor(readonly quantity: number) {
    super(`Quantity must be a positive integer, got ${quantity}`);
  }
}
