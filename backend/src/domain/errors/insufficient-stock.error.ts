import { DomainError } from './domain-error';

export class InsufficientStockError extends DomainError {
  constructor(
    readonly productId: string,
    readonly requested: number,
    readonly available: number,
  ) {
    super(
      `Product ${productId} has ${available} units available, ${requested} requested`,
    );
  }
}
