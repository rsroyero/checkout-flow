import { DomainError } from './domain-error';

export class InsufficientStockError extends DomainError {
  constructor(
    readonly productId: string,
    readonly requested: number,
  ) {
    super(`Product ${productId} does not have ${requested} units available`);
  }
}
